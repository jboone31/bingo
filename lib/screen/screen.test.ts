import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { LeagueEvent } from "@/lib/events/types";
import { draftFeed } from "./feed";
import {
  MAX_WAITING,
  MOMENT_MS,
  emptyMoments,
  pushMoments,
  tickMoments,
} from "./moments";
import { parseScreenGroup } from "./view";

const ev = (
  seq: number,
  type: string,
  payload: Record<string, unknown> = {},
): LeagueEvent => ({
  id: `e${seq}`,
  leagueId: "L",
  seq,
  type,
  payload,
  actorId: null,
  createdAt: "2026-01-01T00:00:00.000Z",
});
const pick = (seq: number, group = 1) =>
  ev(seq, "pick_made", {
    group,
    round: 1,
    name: `P${seq}`,
    text: `Square ${seq}`,
    auto: false,
  });

describe("draftFeed", () => {
  it("keeps draft events only, newest first, each once, and filters by group", () => {
    const events = [
      ev(1, "member_joined", { name: "Sam" }),
      ev(2, "draft_started", { groupCount: 2 }),
      pick(3, 1),
      pick(4, 2),
      pick(4, 2),
      ev(5, "group_finished", { group: 1 }),
      ev(6, "draft_completed", { groups: 2 }),
    ];
    expect(draftFeed(events).map((i) => i.seq)).toEqual([6, 5, 4, 3, 2]);
    expect(draftFeed(events, 2).map((i) => i.seq)).toEqual([6, 4, 2]);
    expect(draftFeed(events, 1)[1]).toMatchObject({
      seq: 5,
      group: 1,
      text: "Group 1 finished its draft",
    });
  });

  it("filters exactly, for any events", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            seq: fc.integer({ min: 1, max: 50 }),
            group: fc.integer({ min: 1, max: 3 }),
          }),
        ),
        fc.integer({ min: 1, max: 3 }),
        (raw, g) => {
          const events = raw.map((r) => pick(r.seq, r.group));
          const items = draftFeed(events, g);
          expect(items.every((i) => i.group === g)).toBe(true);
          const seqs = items.map((i) => i.seq);
          expect(new Set(seqs).size).toBe(seqs.length);
          expect([...seqs].sort((a, b) => b - a)).toEqual(seqs);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("moments", () => {
  it("shows each pick for 5 s, one after another", () => {
    let s = pushMoments(emptyMoments(10), [pick(11), pick(12)]);
    s = tickMoments(s, 0);
    expect(s.showing?.moment.seq).toBe(11);
    expect(tickMoments(s, MOMENT_MS - 1).showing?.moment.seq).toBe(11);
    s = tickMoments(s, MOMENT_MS);
    expect(s.showing?.moment.seq).toBe(12);
    s = tickMoments(s, 2 * MOMENT_MS);
    expect(s.showing).toBeNull();
  });

  it("ignores picks already seen (the snapshot, repeats, catch-up)", () => {
    let s = pushMoments(emptyMoments(10), [pick(9), pick(10)]);
    expect(s.waiting).toEqual([]);
    s = pushMoments(s, [pick(11)]);
    s = pushMoments(s, [pick(11)]);
    expect(s.waiting).toHaveLength(1);
  });

  it("shows or skips every pick in order, never twice, keeping at most 3 waiting", () => {
    fc.assert(
      fc.property(
        fc.array(fc.array(fc.integer({ min: 1, max: 40 }), { maxLength: 6 }), {
          maxLength: 8,
        }),
        fc.array(fc.integer({ min: 0, max: 8000 }), {
          minLength: 8,
          maxLength: 8,
        }),
        (batches, gaps) => {
          let s = emptyMoments(0);
          let now = 0;
          const shown: number[] = [];
          const record = () => {
            const seq = s.showing?.moment.seq;
            if (seq !== undefined && shown[shown.length - 1] !== seq)
              shown.push(seq);
          };
          batches.forEach((batch, i) => {
            s = pushMoments(
              s,
              batch.map((n) => pick(n)),
            );
            expect(s.waiting.length).toBeLessThanOrEqual(MAX_WAITING);
            now += gaps[i];
            s = tickMoments(s, now);
            record();
          });
          for (let i = 0; i < 10; i += 1) {
            now += MOMENT_MS;
            s = tickMoments(s, now);
            record();
          }
          expect(new Set(shown).size).toBe(shown.length);
          expect([...shown].sort((a, b) => a - b)).toEqual(shown);
          const distinct = new Set(batches.flat()).size;
          expect(shown.length + s.skipped).toBeLessThanOrEqual(distinct);
        },
      ),
      { numRuns: 150 },
    );
  });
});

describe("parseScreenGroup", () => {
  it("reads a known group, else all groups; one group is always shown", () => {
    expect(parseScreenGroup("2", [1, 2, 3])).toBe(2);
    expect(parseScreenGroup(["3"], [1, 2, 3])).toBe(3);
    for (const raw of ["4", "x", "", undefined, null, "02x", "-1"]) {
      expect(parseScreenGroup(raw, [1, 2, 3])).toBe("all");
    }
    expect(parseScreenGroup(undefined, [1])).toBe(1);
    expect(parseScreenGroup("2", [1])).toBe(1);
  });
});
