import "server-only";
import type { QueryRunner } from "@/lib/db/server";
import type { ResultsInput } from "./export";
import { positionKey } from "./export";

/**
 * Board export reads, in one repeatable-read transaction each. The server connects as
 * the database owner (RLS does not apply), so membership is checked here, in the same
 * transaction. Both return null for a non-member or a league without boards.
 * Call them as the first statement of a fresh transaction.
 */

async function memberLeague(
  tx: QueryRunner,
  leagueId: string,
  userId: string,
): Promise<{ name: string } | null> {
  await tx.query(`set transaction isolation level repeatable read, read only`);
  const { rows } = await tx.query(
    `select l.name
       from public.leagues l
       join public.league_members m on m.league_id = l.id and m.user_id = $2
      where l.id = $1
        and exists (select 1 from public.board_layouts b where b.league_id = l.id)`,
    [leagueId, userId],
  );
  return rows[0] ? { name: String(rows[0].name) } : null;
}

export interface Results {
  readonly leagueName: string;
  readonly input: ResultsInput;
}

/** Everything the draft results CSV needs. */
export async function readResults(
  tx: QueryRunner,
  leagueId: string,
  userId: string,
): Promise<Results | null> {
  const league = await memberLeague(tx, leagueId, userId);
  if (!league) return null;
  const members = await tx.query(
    `select g.number, m.user_id, coalesce(p.display_name, 'Player') as name
       from public.draft_groups g
       join public.draft_group_members m on m.group_id = g.id
       left join public.profiles p on p.id = m.user_id
      where g.league_id = $1
      order by g.number, m.position`,
    [leagueId],
  );
  const picks = await tx.query(
    `select g.number as group_no, p.pick_number, p.round, p.user_id, p.submission_id,
            p.auto, p.made_at
       from public.draft_picks p
       join public.draft_groups g on g.id = p.group_id
      where p.league_id = $1`,
    [leagueId],
  );
  const squares = await tx.query(
    `select user_id, round, position from public.board_squares where league_id = $1`,
    [leagueId],
  );
  const pool = await tx.query(
    `select id, text, submitter, category from public.submissions
      where league_id = $1 order by seq`,
    [leagueId],
  );

  const groups = new Map<number, { userId: string; name: string }[]>();
  for (const m of members.rows) {
    const n = Number(m.number);
    const list = groups.get(n) ?? [];
    list.push({ userId: String(m.user_id), name: String(m.name) });
    groups.set(n, list);
  }
  return {
    leagueName: league.name,
    input: {
      groups: [...groups].map(([number, list]) => ({ number, members: list })),
      picks: picks.rows.map((p) => ({
        group: Number(p.group_no),
        pickNumber: Number(p.pick_number),
        round: Number(p.round),
        userId: String(p.user_id),
        submissionId: String(p.submission_id),
        auto: p.auto === true,
        madeAt: new Date(p.made_at as string | Date).toISOString(),
      })),
      positions: new Map(
        squares.rows.map((s) => [
          positionKey(String(s.user_id), Number(s.round)),
          Number(s.position),
        ]),
      ),
      pool: pool.rows.map((s) => ({
        id: String(s.id),
        text: String(s.text),
        submitter: String(s.submitter),
        category: String(s.category),
      })),
    },
  };
}

export interface ImageBoard {
  readonly leagueName: string;
  readonly playerName: string;
  readonly squares: readonly {
    position: number;
    round: number;
    text: string;
  }[];
}

/** One player's board for the PNG. Null if the player has no board in the league. */
export async function readBoardForImage(
  tx: QueryRunner,
  leagueId: string,
  viewerId: string,
  playerId: string,
): Promise<ImageBoard | null> {
  const league = await memberLeague(tx, leagueId, viewerId);
  if (!league) return null;
  const { rows } = await tx.query(
    `select b.position, b.round, s.text, coalesce(p.display_name, 'Player') as name
       from public.board_squares b
       join public.submissions s on s.id = b.submission_id
       left join public.profiles p on p.id = b.user_id
      where b.league_id = $1 and b.user_id = $2
      order by b.position`,
    [leagueId, playerId],
  );
  if (rows.length === 0) return null;
  return {
    leagueName: league.name,
    playerName: String(rows[0].name),
    squares: rows.map((r) => ({
      position: Number(r.position),
      round: Number(r.round),
      text: String(r.text),
    })),
  };
}
