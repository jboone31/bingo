import { afterAll, describe, expect, it } from "vitest";
import { closeDb, getSql } from "@/lib/db/server";
import { startedLeague } from "./draftEngine.helpers";
import { asRole, cleanup, createUser, hasDb } from "./helpers";

/** Live checks for board generation, its rules and access. */
describe.skipIf(!hasDb)("boards", { timeout: 180_000 }, () => {
  afterAll(async () => {
    await cleanup();
    await closeDb();
  });

  const tagSeed = (leagueId: string) =>
    getSql()`update public.leagues set seed_scenario = 'draft_complete'
              where id = ${leagueId}`;

  /** A started league forced to the end, which generates boards. */
  async function finished(players: number, groups = 1) {
    const l = await startedLeague({ players, groups });
    await tagSeed(l.id);
    await getSql()`select public.dev_draft_advance(${l.id}, ${players * 25})`;
    return l;
  }

  const layout = (leagueId: string) =>
    getSql()`select round, position from public.board_layouts
              where league_id = ${leagueId} order by round`;

  it("makes one valid layout and a matching board for every member", async () => {
    const l = await finished(3, 2);
    const [lg] =
      await getSql()`select status from public.leagues where id = ${l.id}`;
    expect(lg.status).toBe("in_progress");

    const rows = await layout(l.id);
    expect(rows).toHaveLength(25);
    expect(rows[0]).toEqual({ round: 1, position: 12 });
    expect(new Set(rows.map((r) => r.position)).size).toBe(25);

    const squares = await getSql()`
      select b.user_id, b.position, b.round, b.submission_id, p.submission_id as picked
        from public.board_squares b
        join public.draft_picks p
          on p.league_id = b.league_id and p.user_id = b.user_id and p.round = b.round
       where b.league_id = ${l.id}`;
    expect(squares).toHaveLength(3 * 25);
    const byRound = new Map(rows.map((r) => [r.round, r.position]));
    for (const s of squares) {
      expect(s.submission_id).toBe(s.picked);
      expect(s.position).toBe(byRound.get(s.round));
    }
    for (const user of l.players) {
      const mine = squares.filter((s) => s.user_id === user);
      expect(new Set(mine.map((s) => s.position)).size).toBe(25);
    }

    const events = await getSql()`
      select count(*)::int as n from public.league_events
       where league_id = ${l.id} and type = 'draft_completed'`;
    expect(events[0].n).toBe(1);
  });

  it("does nothing when asked again, and refuses edits", async () => {
    const l = await finished(1);
    const before = await layout(l.id);
    await getSql()`select public.generate_boards(${l.id})`;
    expect(await layout(l.id)).toEqual(before);
    await expect(
      getSql()`update public.board_layouts set position = 0
                where league_id = ${l.id} and round = 2`,
    ).rejects.toThrow(/boards_immutable/);
    await expect(
      getSql()`update public.board_squares set round = 2 where league_id = ${l.id}`,
    ).rejects.toThrow(/boards_immutable/);
  });

  it("refuses to generate when a member is missing picks, writing nothing", async () => {
    const l = await startedLeague({ players: 2 });
    await expect(
      getSql()`select public.generate_boards(${l.id})`,
    ).rejects.toThrow(/board_generation_failed/);
    expect(await layout(l.id)).toHaveLength(0);
  });

  it("does not give every league the same layout", async () => {
    const layouts = [];
    for (let i = 0; i < 3; i += 1) {
      const l = await finished(1);
      layouts.push(JSON.stringify(await layout(l.id)));
    }
    expect(new Set(layouts).size).toBeGreaterThan(1);
  });

  it("lets members read boards, hides them from others, refuses writes", async () => {
    const l = await finished(2);
    const stranger = await createUser({ full_name: "B Stranger" });
    const seen = await asRole(
      "authenticated",
      l.players[1],
      (tx) =>
        tx`select user_id from public.board_squares where league_id = ${l.id}`,
    );
    expect(seen).toHaveLength(50);
    const layoutSeen = await asRole(
      "authenticated",
      l.players[1],
      (tx) => tx`select 1 from public.board_layouts where league_id = ${l.id}`,
    );
    expect(layoutSeen).toHaveLength(25);
    const hidden = await asRole(
      "authenticated",
      stranger,
      (tx) => tx`select 1 from public.board_squares where league_id = ${l.id}`,
    );
    expect(hidden).toHaveLength(0);
    await expect(
      asRole(
        "authenticated",
        l.players[0],
        (tx) => tx`delete from public.board_squares where league_id = ${l.id}`,
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asRole(
        "authenticated",
        l.players[0],
        (tx) => tx`select public.generate_boards(${l.id})`,
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("removes boards with the league", async () => {
    const l = await finished(1);
    await getSql()`delete from public.leagues where id = ${l.id}`;
    const left = await getSql()`
      select (select count(*) from public.board_layouts where league_id = ${l.id})::int as l,
             (select count(*) from public.board_squares where league_id = ${l.id})::int as s`;
    expect(left[0]).toEqual({ l: 0, s: 0 });
  });
});
