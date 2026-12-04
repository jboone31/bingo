import { afterAll, describe, expect, it } from "vitest";
import { closeDb, getSql, withTransaction } from "@/lib/db/server";
import { resultRows } from "@/lib/boards/export";
import { readBoardForImage, readResults } from "@/lib/boards/results";
import { startedLeague } from "./draftEngine.helpers";
import { cleanup, createUser, hasDb } from "./helpers";

/** Live checks for the board export readers. */
describe.skipIf(!hasDb)("board export", { timeout: 180_000 }, () => {
  afterAll(async () => {
    await cleanup();
    await closeDb();
  });

  /** A finished league of 2 players with 5 squares nobody drafted. */
  async function finished() {
    const l = await startedLeague({ players: 2, extraPool: 5 });
    await getSql()`update public.leagues set seed_scenario = 'draft_complete'
                    where id = ${l.id}`;
    await getSql()`select public.dev_draft_advance(${l.id}, 50)`;
    return l;
  }

  it("reads every pick and the undrafted squares, consistent with the boards", async () => {
    const l = await finished();
    const results = await withTransaction((tx) =>
      readResults(tx, l.id, l.players[0]),
    );
    expect(results).not.toBeNull();
    const rows = resultRows(results!.input);
    expect(rows.filter((r) => r[0] === "drafted")).toHaveLength(50);
    expect(rows.filter((r) => r[0] === "undrafted")).toHaveLength(5);
    // Every drafted row has a board position from row 1 to 5 and column 1 to 5.
    for (const r of rows.filter((x) => x[0] === "drafted")) {
      expect(Number(r[9])).toBeGreaterThanOrEqual(1);
      expect(Number(r[9])).toBeLessThanOrEqual(5);
      expect(Number(r[10])).toBeGreaterThanOrEqual(1);
      expect(Number(r[10])).toBeLessThanOrEqual(5);
    }
    // Round 1 is always the center.
    for (const r of rows.filter((x) => x[0] === "drafted" && x[2] === "1")) {
      expect([r[9], r[10]]).toEqual(["3", "3"]);
    }
  });

  it("reads one board for the image", async () => {
    const l = await finished();
    const board = await withTransaction((tx) =>
      readBoardForImage(tx, l.id, l.players[0], l.players[1]),
    );
    expect(board!.squares).toHaveLength(25);
    expect(board!.squares.find((s) => s.position === 12)?.round).toBe(1);
    expect(board!.playerName).toBe("E Player 1");
  });

  it("refuses non-members, unknown players and leagues without boards", async () => {
    const l = await finished();
    const stranger = await createUser({ full_name: "X Stranger" });
    expect(
      await withTransaction((tx) => readResults(tx, l.id, stranger)),
    ).toBeNull();
    expect(
      await withTransaction((tx) =>
        readBoardForImage(tx, l.id, stranger, l.players[0]),
      ),
    ).toBeNull();
    expect(
      await withTransaction((tx) =>
        readBoardForImage(tx, l.id, l.players[0], stranger),
      ),
    ).toBeNull();
    const running = await startedLeague({ players: 1 });
    expect(
      await withTransaction((tx) =>
        readResults(tx, running.id, running.players[0]),
      ),
    ).toBeNull();
  });
});
