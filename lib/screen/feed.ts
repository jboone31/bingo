import { describeEvent } from "@/lib/events/describe";
import type { LeagueEvent } from "@/lib/events/types";

/** The draft event types the fuller feed shows. */
export const DRAFT_EVENT_TYPES = [
  "draft_started",
  "pick_made",
  "group_finished",
  "draft_completed",
] as const;

export interface FeedItem {
  readonly seq: number;
  /** The group the event belongs to, or null for the whole league. */
  readonly group: number | null;
  readonly type: string;
  readonly text: string;
  /** ISO timestamp. */
  readonly at: string;
}

/** "all", or one group's number. */
export type GroupFilter = "all" | number;

const isDraftEvent = (e: LeagueEvent) =>
  (DRAFT_EVENT_TYPES as readonly string[]).includes(e.type);

/**
 * Draft events as feed items, newest first, each once. A group filter keeps that
 * group's events plus league-wide ones (the start and the end).
 */
export function draftFeed(
  events: readonly LeagueEvent[],
  filter: GroupFilter = "all",
): FeedItem[] {
  const bySeq = new Map<number, LeagueEvent>();
  for (const e of events)
    if (isDraftEvent(e) && !bySeq.has(e.seq)) bySeq.set(e.seq, e);
  const items: FeedItem[] = [];
  for (const e of bySeq.values()) {
    const raw = e.payload.group;
    const group = typeof raw === "number" && Number.isInteger(raw) ? raw : null;
    if (filter !== "all" && group !== null && group !== filter) continue;
    items.push({
      seq: e.seq,
      group,
      type: e.type,
      text: describeEvent(e),
      at: e.createdAt,
    });
  }
  return items.sort((a, b) => b.seq - a.seq);
}
