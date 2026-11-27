import { afterAll, describe, expect, it } from "vitest";
import { closeDb, getSql, withTransaction } from "@/lib/db/server";
import { readRoomSnapshot } from "@/lib/draftRoom/snapshot";
import { pick, queue, startedLeague } from "./draftEngine.helpers";
import { cleanup, createUser, hasDb } from "./helpers";

/** Live checks for the draft room snapshot. */
describe.skipIf(!hasDb)("draft room snapshot", { timeout: 120_000 }, () => {
  afterAll(async () => {
    await cleanup();
    await closeDb();
  });

  const read = (leagueId: string, userId: string) =>
    withTransaction((tx) => readRoomSnapshot(tx, leagueId, userId));

  it("returns groups, clocks, picks, the pool and the caller's queue only", async () => {
    const l = await startedLeague({ players: 2 });
    const [first, second] = [...l.groups.values()][0];
    await queue(l.id, first, [l.submissions[1], l.submissions[2]]);
    await queue(l.id, second, [l.submissions[3]]);
    await pick(l.id, first, l.submissions[1], 1);

    const snap = (await read(l.id, first))!;
    expect(snap.status).toBe("drafting");
    expect(snap.myGroup).toBe(1);
    expect(snap.pool).toHaveLength(l.submissions.length);
    expect(snap.pool[0].id).toBe(l.submissions[0]);
    expect(snap.queue).toEqual([l.submissions[2]]);
    const g = snap.groups[0];
    expect(g.order.map((o) => o.userId)).toEqual([first, second]);
    expect(g.nextPick).toBe(2);
    expect(g.deadline).not.toBeNull();
    expect(g.picks).toEqual([
      {
        pickNumber: 1,
        round: 1,
        userId: first,
        submissionId: l.submissions[1],
        auto: false,
      },
    ]);
    const [{ last_event_seq }] = await getSql()`
      select last_event_seq from public.leagues where id = ${l.id}`;
    expect(snap.lastSeq).toBe(Number(last_event_seq));
    // The other player's snapshot has their own queue.
    expect((await read(l.id, second))!.queue).toEqual([l.submissions[3]]);
  });

  it("refuses a non-member", async () => {
    const l = await startedLeague({ players: 1 });
    const stranger = await createUser({ full_name: "R Stranger" });
    expect(await read(l.id, stranger)).toBeNull();
  });

  it("is consistent with lastSeq when a pick lands at the same time", async () => {
    const l = await startedLeague({ players: 1, extraPool: 5 });
    const [only] = l.players;
    const [snap] = await Promise.all([
      read(l.id, only),
      pick(l.id, only, l.submissions[0], 1),
    ]);
    const events = await getSql()`
      select seq from public.league_events
       where league_id = ${l.id} and type = 'pick_made'`;
    const pickSeq = Number(events[0].seq);
    const hasPick = snap!.groups[0].picks.length === 1;
    // Either the snapshot includes the pick and its event number, or neither.
    expect(hasPick).toBe(snap!.lastSeq >= pickSeq);
  });
});
