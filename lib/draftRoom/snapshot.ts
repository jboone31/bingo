import "server-only";
import type { QueryRunner } from "@/lib/db/server";
import type { LeagueStatus } from "@/lib/leagues/types";
import type { RoomGroup, RoomPick, RoomSnapshot } from "./types";

/**
 * The draft room's snapshot, read in one repeatable-read transaction so every part
 * reflects the same moment as `lastSeq`. Separate RLS reads could not promise that.
 * The server connects as the database owner (RLS does not apply), so this checks
 * membership itself and returns only the caller's own queue. Returns null for a
 * non-member or a missing league.
 *
 * Call it as the first statement of a fresh transaction.
 */
export async function readRoomSnapshot(
  tx: QueryRunner,
  leagueId: string,
  userId: string,
): Promise<RoomSnapshot | null> {
  await tx.query(`set transaction isolation level repeatable read, read only`);
  const { rows: leagueRows } = await tx.query(
    `select l.status, l.pick_seconds, l.last_event_seq
       from public.leagues l
       join public.league_members m on m.league_id = l.id and m.user_id = $2
      where l.id = $1`,
    [leagueId, userId],
  );
  const league = leagueRows[0];
  if (!league) return null;

  const [members, clocks, picks, pool, queue] = [
    await tx.query(
      `select g.id as group_id, g.number, m.user_id, m.position,
              coalesce(p.display_name, 'Player') as name
         from public.draft_groups g
         join public.draft_group_members m on m.group_id = g.id
         left join public.profiles p on p.id = m.user_id
        where g.league_id = $1
        order by g.number, m.position`,
      [leagueId],
    ),
    await tx.query(
      `select group_id, next_pick, total_picks, deadline, finished_at
         from public.draft_clocks where league_id = $1`,
      [leagueId],
    ),
    await tx.query(
      `select group_id, pick_number, round, user_id, submission_id, auto
         from public.draft_picks where league_id = $1
        order by group_id, pick_number`,
      [leagueId],
    ),
    await tx.query(
      `select id, text, submitter, category
         from public.submissions where league_id = $1 order by seq`,
      [leagueId],
    ),
    await tx.query(
      `select submission_id from public.queue_items
        where league_id = $1 and user_id = $2 order by position`,
      [leagueId, userId],
    ),
  ];

  const groups = new Map<string, RoomGroup & { picks: RoomPick[] }>();
  let myGroup: number | null = null;
  for (const m of members.rows) {
    const id = String(m.group_id);
    let g = groups.get(id);
    if (!g) {
      g = {
        number: Number(m.number),
        order: [],
        nextPick: 1,
        totalPicks: 0,
        deadline: null,
        finished: false,
        picks: [],
      };
      groups.set(id, g);
    }
    (g.order as { userId: string; name: string }[]).push({
      userId: String(m.user_id),
      name: String(m.name),
    });
    if (String(m.user_id) === userId) myGroup = Number(m.number);
  }
  for (const c of clocks.rows) {
    const g = groups.get(String(c.group_id));
    if (!g) continue;
    groups.set(String(c.group_id), {
      ...g,
      nextPick: Number(c.next_pick),
      totalPicks: Number(c.total_picks),
      deadline:
        c.deadline === null
          ? null
          : new Date(c.deadline as string | Date).toISOString(),
      finished: c.finished_at !== null,
    });
  }
  for (const p of picks.rows) {
    groups.get(String(p.group_id))?.picks.push({
      pickNumber: Number(p.pick_number),
      round: Number(p.round),
      userId: String(p.user_id),
      submissionId: String(p.submission_id),
      auto: p.auto === true,
    });
  }

  return {
    lastSeq: Number(league.last_event_seq),
    status: league.status as LeagueStatus,
    pickSeconds: Number(league.pick_seconds),
    myGroup,
    groups: [...groups.values()].sort((a, b) => a.number - b.number),
    pool: pool.rows.map((s) => ({
      id: String(s.id),
      text: String(s.text),
      submitter: String(s.submitter),
      category: String(s.category),
    })),
    queue: queue.rows.map((q) => String(q.submission_id)),
  };
}
