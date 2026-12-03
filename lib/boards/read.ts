import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

/** Board reads through the signed-in user's session (members only, by RLS). */

export interface BoardSquare {
  readonly position: number;
  readonly round: number;
  readonly text: string;
  readonly submitter: string;
  readonly category: string;
}

/** One player's board, by position. Empty before boards exist. */
export async function getBoard(
  leagueId: string,
  userId: string,
): Promise<BoardSquare[]> {
  const supabase = createClient(await cookies());
  const { data } = await supabase
    .from("board_squares")
    .select(
      "position, round, submissions!board_squares_submission_fkey(text, submitter, category)",
    )
    .eq("league_id", leagueId)
    .eq("user_id", userId)
    .order("position", { ascending: true });
  return (data ?? []).map((row) => {
    const s = (
      Array.isArray(row.submissions) ? row.submissions[0] : row.submissions
    ) as {
      text?: string;
      submitter?: string;
      category?: string;
    } | null;
    return {
      position: Number(row.position),
      round: Number(row.round),
      text: s?.text ?? "",
      submitter: s?.submitter ?? "",
      category: s?.category ?? "",
    };
  });
}

/** Which members have a board (user ids). */
export async function getBoardOwners(leagueId: string): Promise<Set<string>> {
  const supabase = createClient(await cookies());
  const { data } = await supabase
    .from("board_squares")
    .select("user_id")
    .eq("league_id", leagueId)
    .eq("position", 12);
  return new Set((data ?? []).map((r) => String(r.user_id)));
}
