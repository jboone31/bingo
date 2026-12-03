"use client";
import { eventFromRow, type EventRow } from "@/lib/events/rows";
import type { LeagueEvent } from "@/lib/events/types";
import { DRAFT_EVENT_TYPES } from "@/lib/screen/feed";
import { createClient } from "@/utils/supabase/client";

const COLUMNS = "id, league_id, seq, type, payload, actor_id, created_at";

/**
 * Draft events newest first, read through RLS (members only): the latest `limit`, or
 * the `limit` before `beforeSeq`. Returns [] on any failure (the feed keeps what it
 * has).
 */
export async function loadDraftEvents(
  leagueId: string,
  beforeSeq: number | null,
  limit: number,
): Promise<LeagueEvent[]> {
  try {
    let query = createClient()
      .from("league_events")
      .select(COLUMNS)
      .eq("league_id", leagueId)
      .in("type", [...DRAFT_EVENT_TYPES]);
    if (beforeSeq !== null) query = query.lt("seq", beforeSeq);
    const { data, error } = await query
      .order("seq", { ascending: false })
      .limit(limit);
    if (error) return [];
    const out: LeagueEvent[] = [];
    for (const row of (data ?? []) as EventRow[]) {
      const e = eventFromRow(row);
      if (e) out.push(e);
    }
    return out;
  } catch {
    return [];
  }
}
