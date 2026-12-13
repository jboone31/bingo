import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { onClock } from "@/lib/draft/engine";
import {
  defaultChoice,
  groupRounds,
  pickChoices,
  playerRounds,
  resolveTarget,
} from "./picks";
import type { RoomGroup, RoomSnapshot } from "./types";

const names = ["Me", "Sam", "Ada", "Bo", "Cy"];
const players = names.map((name) => ({ userId: name.toLowerCase(), name }));

function group(
  number: number,
  size: number,
  pickCount: number,
  first = 0,
): RoomGroup {
  const order = players.slice(first, first + size);
  const picks = Array.from({ length: pickCount }, (_, i) => {
    const { round, position } = onClock(i + 1, size);
    return {
      pickNumber: i + 1,
      round,
      userId: order[position - 1].userId,
      submissionId: `s${i}`,
      auto: false,
    };
  });
  return {
    number,
    order,
    nextPick: pickCount + 1,
    totalPicks: size * 25,
    deadline: "2030-01-01T00:00:00Z",
    finished: false,
    picks,
  };
}

const state = (groups: RoomGroup[], myGroup: number | null): RoomSnapshot => ({
  lastSeq: 1,
  status: "drafting",
  pickSeconds: 60,
  myGroup,
  groups,
  pool: [],
  queue: [],
});

describe("pickChoices", () => {
  it("puts you first, then your group, then the others in order", () => {
    const s = state([group(1, 2, 0, 2), group(3, 1, 0, 4), group(2, 2, 0)], 2);
    const choices = pickChoices(s, "me");
    expect(choices[0]).toEqual({ value: "me", label: "You" });
    expect(choices.slice(1).map((c) => c.label)).toEqual([
      "Group 2 (yours)",
      "Group 1",
      "Group 3",
    ]);
    const mine = choices[1] as unknown as { options: { label: string }[] };
    expect(mine.options.map((o) => o.label)).toEqual(["Everyone", "Sam"]);
  });

  it("has no You entry before you are in a group, and defaults to a group", () => {
    const s = state([group(1, 2, 0)], null);
    expect(pickChoices(s, "me")[0]).toMatchObject({ label: "Group 1" });
    expect(defaultChoice(s)).toBe("g:1");
    expect(defaultChoice(state([group(1, 2, 0)], 1))).toBe("me");
  });
});

describe("resolveTarget", () => {
  const s = state([group(1, 2, 0), group(2, 2, 0, 2)], 1);
  it("finds you, a player and a group", () => {
    expect(resolveTarget(s, "me", "me")).toMatchObject({
      kind: "player",
      isYou: true,
    });
    expect(resolveTarget(s, "me", "p:2:bo")).toMatchObject({
      kind: "player",
      isYou: false,
      player: { name: "Bo" },
    });
    expect(resolveTarget(s, "me", "g:2")).toMatchObject({ kind: "group" });
  });
  it("returns null for anything that matches nothing", () => {
    for (const value of ["", "x", "g:9", "p:1:nobody", "p:2:me", "g:1:x"]) {
      expect(resolveTarget(s, "me", value)).toBeNull();
    }
  });
});

describe("playerRounds", () => {
  it("lists a player's picks and whether they are on the clock", () => {
    const g = group(1, 3, 4);
    // Pick 5 is round 2, position 2 (snake): the middle player.
    expect(playerRounds(g, g.order[1].userId)).toMatchObject({
      clockRound: 2,
    });
    expect(
      playerRounds(g, g.order[1].userId).picks.map((p) => p.round),
    ).toEqual([1]);
    expect(playerRounds(g, g.order[0].userId).clockRound).toBeNull();
  });
});

describe("groupRounds", () => {
  it("lists each reached round in pick order and leaves later rounds out", () => {
    const g = group(1, 3, 4);
    const rounds = groupRounds(g);
    expect(rounds.map((r) => r.round)).toEqual([1, 2]);
    expect(rounds[1].cells.map((c) => c.player.name)).toEqual(["Ada", "Sam"]);
    expect(rounds[1].cells.map((c) => c.onClock)).toEqual([false, true]);
  });

  it("matches the pick order for any size and progress", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 0, max: 60 }),
        (size, done) => {
          const g = group(1, size, Math.min(done, size * 25));
          const flat = groupRounds(g).flatMap((r) => r.cells);
          const picked = flat.filter((c) => c.pick);
          expect(picked.map((c) => c.pick!.pickNumber)).toEqual(
            g.picks.map((p) => p.pickNumber),
          );
          expect(flat.filter((c) => c.onClock).length).toBeLessThanOrEqual(1);
        },
      ),
      { numRuns: 100 },
    );
  });
});
