"use client";
import type { BoardSquare } from "@/lib/boards/read";
import { createClient } from "@/utils/supabase/client";

/** One player's board through RLS (members only). Empty on any failure. */
export async function loadBoard(
  leagueId: string,
  userId: string,
): Promise<BoardSquare[]> {
  try {
    const { data, error } = await createClient()
      .from("board_squares")
      .select(
        "position, round, submissions!board_squares_submission_fkey(text, submitter, category)",
      )
      .eq("league_id", leagueId)
      .eq("user_id", userId)
      .order("position", { ascending: true });
    if (error) return [];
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
  } catch {
    return [];
  }
}
