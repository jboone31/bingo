import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { onClock, settle, type ModelLeague } from "@/lib/draft/engine";
import type { LeagueEvent } from "@/lib/events/types";
import { DEFAULT_QUERY, type PoolQuery } from "@/lib/pool/query";
import { formatClock, isUrgent, titleFor, URGENT_MS } from "./alert";
import { filterPool, poolCategories, poolSubmitters } from "./filter";
import { applyEvents } from "./reduce";
import {
  availablePool,
  currentCell,
  describeTaken,
  groupGrid,
  myPicks,
  playerOnClock,
  turnState,
  whereTaken,
} from "./select";
import type { RoomGroup, RoomSnapshot } from "./types";

function seeded(seed: number) {
  let a = seed >>> 0;
  return (max: number) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * max);
  };
}

const pool = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `s${i}`,
    text: `Square ${i}`,
    submitter: "",
    category: "",
  }));

/** A started room: groups of the given sizes, no picks, viewer in group 1. */
function room(sizes: number[], viewer = "u0"): RoomSnapshot {
  let u = 0;
  const groups: RoomGroup[] = sizes.map((size, i) => ({
    number: i + 1,
    order: Array.from({ length: size }, () => {
      const id = `u${u++}`;
      return { userId: id, name: id.toUpperCase() };
    }),
    nextPick: 1,
    totalPicks: size * 25,
    deadline: "2026-01-01T00:01:00.000Z",
    finished: false,
    picks: [],
  }));
  const mine = groups.find((g) => g.order.some((o) => o.userId === viewer));
  return {
    lastSeq: 10,
    status: "drafting",
    pickSeconds: 60,
    myGroup: mine?.number ?? null,
    groups,
    pool: pool(Math.max(...sizes) * 25 + 5),
    queue: [],
  };
}

/** The `pick_made` events the model engine's settle would produce, from seq 11. */
function eventsFromModel(state: RoomSnapshot, seed: number): LeagueEvent[] {
  const league: ModelLeague = {
    pickSeconds: 60,
    pool: state.pool.map((s) => s.id),
    queues: {},
    groups: state.groups.map((g) => ({
      order: g.order.map((o) => o.userId),
      picks: [],
      nextPick: 1,
      deadline: 0,
    })),
    bots: new Set(state.groups.flatMap((g) => g.order.map((o) => o.userId))),
    completed: false,
  };
  const { league: after } = settle(league, 1000, seeded(seed));
  const events: LeagueEvent[] = [];
  let seq = state.lastSeq;
  // Interleave groups pick by pick, as concurrent groups would.
  const longest = Math.max(...after.groups.map((g) => g.picks.length));
  for (let i = 0; i < longest; i += 1) {
    after.groups.forEach((g, gi) => {
      const p = g.picks[i];
      if (!p) return;
      const size = g.order.length;
      const last = p.pickNumber === size * 25;
      const nextNo = p.pickNumber + 1;
      events.push({
        id: `e${seq + 1}`,
        leagueId: "L",
        seq: ++seq,
        type: "pick_made",
        actorId: null,
        createdAt: "2026-01-01T00:00:00Z",
        payload: {
          group: gi + 1,
          round: p.round,
          pickNumber: p.pickNumber,
          userId: p.userId,
          submissionId: p.submissionId,
          auto: true,
          next: last
            ? null
            : {
                pickNumber: nextNo,
                userId: g.order[onClock(nextNo, size).position - 1],
                deadline: "2026-01-01T00:02:00.000Z",
              },
        },
      });
    });
  }
  return events;
}

describe("applyEvents", () => {
  it("is idempotent and ignores events already reflected", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 3 }), {
          minLength: 1,
          maxLength: 3,
        }),
        fc.integer(),
        (sizes, seed) => {
          const start = room(sizes);
          const events = eventsFromModel(start, seed);
          const once = applyEvents(start, events);
          expect(applyEvents(once, events)).toEqual(once);
          // Applying the stream in two halves, or shuffled, gives the same result.
          const half = Math.floor(events.length / 2);
          const split = applyEvents(
            applyEvents(start, events.slice(0, half)),
            events,
          );
          expect(split).toEqual(once);
          const reversed = applyEvents(start, [...events].reverse());
          expect(reversed).toEqual(once);
          // Every group ends with 25 picks per player and is finished.
          for (const g of once.groups) {
            expect(g.picks).toHaveLength(g.order.length * 25);
            expect(g.finished).toBe(true);
            expect(g.picks.map((p) => p.pickNumber)).toEqual(
              g.picks.map((_, i) => i + 1),
            );
          }
          expect(once.lastSeq).toBe(start.lastSeq + events.length);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("skips events at or below lastSeq", () => {
    const start = room([2]);
    const [first] = eventsFromModel(start, 1);
    const old = { ...first, seq: start.lastSeq };
    expect(applyEvents(start, [old])).toEqual(start);
  });

  it("advances the clock from the event and drops the square from my queue only in my group", () => {
    const start = { ...room([2, 2]), queue: ["s3", "s4"] };
    const mine = applyEvents(start, [
      {
        id: "e",
        leagueId: "L",
        seq: 11,
        type: "pick_made",
        actorId: null,
        createdAt: "",
        payload: {
          group: 2,
          round: 1,
          pickNumber: 1,
          userId: "u2",
          submissionId: "s3",
          auto: false,
          next: {
            pickNumber: 2,
            userId: "u3",
            deadline: "2026-01-01T00:05:00Z",
          },
        },
      },
    ]);
    // Group 2 is not the viewer's (u0 is in group 1): the queue keeps s3.
    expect(mine.queue).toEqual(["s3", "s4"]);
    expect(mine.groups[1].nextPick).toBe(2);
    expect(mine.groups[1].deadline).toBe("2026-01-01T00:05:00.000Z");
    const again = applyEvents(mine, [
      {
        id: "f",
        leagueId: "L",
        seq: 12,
        type: "pick_made",
        actorId: null,
        createdAt: "",
        payload: {
          group: 1,
          round: 1,
          pickNumber: 1,
          userId: "u0",
          submissionId: "s4",
          auto: false,
          next: {
            pickNumber: 2,
            userId: "u1",
            deadline: "2026-01-01T00:06:00Z",
          },
        },
      },
    ]);
    expect(again.queue).toEqual(["s3"]);
  });

  it("finishes groups, completes the draft, and only advances seq for other types", () => {
    const start = room([1]);
    const done = applyEvents(start, [
      {
        id: "a",
        leagueId: "L",
        seq: 11,
        type: "member_joined",
        actorId: null,
        createdAt: "",
        payload: {},
      },
      {
        id: "b",
        leagueId: "L",
        seq: 12,
        type: "group_finished",
        actorId: null,
        createdAt: "",
        payload: { group: 1 },
      },
      {
        id: "c",
        leagueId: "L",
        seq: 13,
        type: "draft_completed",
        actorId: null,
        createdAt: "",
        payload: {},
      },
    ]);
    expect(done.groups[0].finished).toBe(true);
    expect(done.status).toBe("in_progress");
    expect(done.lastSeq).toBe(13);
  });
});

describe("selectors", () => {
  it("knows whose turn it is", () => {
    const start = room([3]);
    expect(turnState(start, "u0")).toBe("yours");
    expect(turnState(start, "u1")).toBe("next");
    expect(turnState(start, "u2")).toBe("waiting");
    expect(turnState({ ...start, status: "in_progress" }, "u0")).toBe(
      "complete",
    );
    const finished = {
      ...start,
      groups: [{ ...start.groups[0], finished: true }],
    };
    expect(turnState(finished, "u0")).toBe("finished");
    // Pick 3 in a group of 3 is position 3; pick 4 snakes back to position 3.
    const g = { ...start.groups[0], nextPick: 3 };
    expect(playerOnClock(g)?.userId).toBe("u2");
    expect(turnState({ ...start, groups: [g] }, "u2")).toBe("yours");
    expect(turnState({ ...start, groups: [g] }, "u1")).toBe("waiting");
  });

  it("hides squares picked in my group only, and says where squares went", () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const start = room([2, 2]);
        const events = eventsFromModel(start, seed).slice(0, 7);
        const state = applyEvents(start, events);
        const available = new Set(availablePool(state).map((s) => s.id));
        const mine = new Set(state.groups[0].picks.map((p) => p.submissionId));
        const theirs = state.groups[1].picks.map((p) => p.submissionId);
        for (const id of mine) expect(available.has(id)).toBe(false);
        for (const id of theirs)
          if (!mine.has(id)) expect(available.has(id)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it("describes where a square was taken", () => {
    const start = room([1, 1]);
    const state = {
      ...start,
      groups: [
        {
          ...start.groups[0],
          picks: [
            {
              pickNumber: 1,
              round: 1,
              userId: "u0",
              submissionId: "s1",
              auto: false,
            },
          ],
        },
        {
          ...start.groups[1],
          picks: [
            {
              pickNumber: 1,
              round: 1,
              userId: "u1",
              submissionId: "s1",
              auto: true,
            },
          ],
        },
      ],
    };
    expect(describeTaken(whereTaken(state, "s1"))).toBe(
      "Taken in your group by U0 · Group 2: U1",
    );
    expect(whereTaken(state, "s2")).toEqual([]);
    expect(myPicks(state, "u0")).toHaveLength(1);
  });

  it("places every pick in the grid cell onClock says", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 4 }),
        fc.integer(),
        (size, seed) => {
          const start = room([size]);
          const state = applyEvents(
            start,
            eventsFromModel(start, seed).slice(0, size * 3 + 1),
          );
          const g = state.groups[0];
          const grid = groupGrid(g);
          expect(grid).toHaveLength(25);
          for (const pick of g.picks) {
            const { round, position } = onClock(pick.pickNumber, size);
            expect(grid[round - 1][position - 1]).toEqual(pick);
          }
          const cell = currentCell(g);
          expect(cell).not.toBeNull();
          expect(grid[cell![0]][cell![1]]).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });
});

/** A plain reference for the pool rules, to check filterPool against. */
function reference(
  rows: { text: string; submitter: string; category: string }[],
  q: PoolQuery,
) {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const term = q.q.split("*").join("").toLowerCase();
  const kept = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) =>
      q.category.kind === "all"
        ? true
        : q.category.kind === "none"
          ? row.category === ""
          : norm(row.category) === q.category.key,
    )
    .filter(
      ({ row }) =>
        q.submitter === "" ||
        row.submitter.split(";").map(norm).includes(q.submitter),
    )
    .filter(({ row }) => row.text.toLowerCase().indexOf(term) !== -1);
  if (q.sort !== "added") {
    const key = q.sort;
    kept.sort((a, b) => {
      const x = a.row[key].toLowerCase();
      const y = b.row[key].toLowerCase();
      return x < y ? -1 : x > y ? 1 : a.index - b.index;
    });
  }
  return kept.map(({ row }) => row);
}

describe("filterPool", () => {
  const arbRow = fc.record({
    text: fc.string({ maxLength: 12 }),
    submitter: fc.constantFrom(
      "",
      "Sam",
      "sam",
      "Ada",
      "Sam; Ada",
      "Ada;  sam ; Bo",
      "Samantha",
    ),
    category: fc.constantFrom(
      "",
      "Sports",
      "sports",
      " Sports ",
      "Pop  Culture",
      "Misc.",
    ),
  });
  const arbQuery: fc.Arbitrary<PoolQuery> = fc.record({
    category: fc.oneof(
      fc.constant({ kind: "all" as const }),
      fc.constant({ kind: "none" as const }),
      fc
        .constantFrom("sports", "pop culture", "misc.")
        .map((key) => ({ kind: "named" as const, key })),
    ),
    submitter: fc.constantFrom("", "", "sam", "ada", "bo", "sa"),
    q: fc.oneof(
      fc.constant(""),
      fc.constantFrom("%", "_", "a*", "S", "\\"),
      fc.string({ maxLength: 3 }),
    ),
    sort: fc.constantFrom("added", "text", "submitter", "category"),
  });

  it("matches the pool rules, with stable ties", () => {
    fc.assert(
      fc.property(fc.array(arbRow, { maxLength: 30 }), arbQuery, (rows, q) => {
        expect(filterPool(rows, q)).toEqual(reference(rows, q));
      }),
      { numRuns: 300 },
    );
  });

  it("matches a whole submitter name, alone or among several", () => {
    const rows = [
      { text: "a", submitter: "Sam", category: "" },
      { text: "b", submitter: "Alex; sam", category: "" },
      { text: "c", submitter: "Samantha", category: "" },
      { text: "d", submitter: "", category: "" },
    ];
    expect(
      filterPool(rows, { ...DEFAULT_QUERY, submitter: "sam" }).map(
        (r) => r.text,
      ),
    ).toEqual(["a", "b"]);
    expect(poolSubmitters(rows)).toEqual([
      { key: "alex", label: "Alex", count: 1 },
      { key: "sam", label: "Sam", count: 2 },
      { key: "samantha", label: "Samantha", count: 1 },
    ]);
  });

  it("treats % and _ literally and drops *", () => {
    const rows = [
      { text: "100% sure", submitter: "", category: "" },
      { text: "under_score", submitter: "", category: "" },
      { text: "ab", submitter: "", category: "" },
    ];
    expect(
      filterPool(rows, { ...DEFAULT_QUERY, q: "%" }).map((r) => r.text),
    ).toEqual(["100% sure"]);
    expect(
      filterPool(rows, { ...DEFAULT_QUERY, q: "_" }).map((r) => r.text),
    ).toEqual(["under_score"]);
    expect(
      filterPool(rows, { ...DEFAULT_QUERY, q: "a*b" }).map((r) => r.text),
    ).toEqual(["ab"]);
  });

  it("lists categories ignoring case, with counts", () => {
    expect(
      poolCategories([
        { text: "", submitter: "", category: "Sports" },
        { text: "", submitter: "", category: "sports" },
        { text: "", submitter: "", category: "" },
        { text: "", submitter: "", category: "Art" },
      ]),
    ).toEqual([
      { key: "art", label: "Art", count: 1 },
      { key: "sports", label: "Sports", count: 2 },
    ]);
  });
});

describe("alert", () => {
  it("titles your turn with the time left", () => {
    expect(titleFor("yours", 42_000, "Draft")).toBe("Your pick, 0:42");
    expect(titleFor("yours", null, "Draft")).toBe("Your pick");
    expect(titleFor("waiting", 42_000, "Draft")).toBe("Draft");
    expect(formatClock(61_000)).toBe("1:01");
  });

  it("is urgent only on your turn in the last 10 seconds", () => {
    expect(isUrgent("yours", URGENT_MS)).toBe(true);
    expect(isUrgent("yours", URGENT_MS + 1)).toBe(false);
    expect(isUrgent("waiting", 1000)).toBe(false);
    expect(isUrgent("yours", null)).toBe(false);
  });
});
