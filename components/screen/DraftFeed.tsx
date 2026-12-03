"use client";
import { useEffect, useMemo, useState } from "react";
import { LocalTime } from "@/components/LocalTime";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import type { LeagueEvent } from "@/lib/events/types";
import { draftFeed, type GroupFilter } from "@/lib/screen/feed";
import styles from "./DraftFeed.module.css";
import { loadDraftEvents } from "./loadDraftEvents";

/** Events read per "Show more", and on first load. */
export const FEED_PAGE = 100;

/**
 * Draft events across every group, newest first: recent history read on mount, plus
 * the live events passed in. A group filter, and "Show more" for older events. With
 * `limit` (the big screen) it shows that many, with no filter or "Show more".
 */
export function DraftFeed({
  leagueId,
  live,
  groups,
  limit,
  large = false,
}: {
  leagueId: string;
  live: readonly LeagueEvent[];
  groups: readonly number[];
  limit?: number;
  large?: boolean;
}) {
  const [history, setHistory] = useState<LeagueEvent[]>([]);
  const [more, setMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<GroupFilter>("all");

  useEffect(() => {
    let cancelled = false;
    void loadDraftEvents(leagueId, null, limit ?? FEED_PAGE).then((events) => {
      if (cancelled) return;
      setHistory(events);
      setMore(events.length === (limit ?? FEED_PAGE));
    });
    return () => {
      cancelled = true;
    };
  }, [leagueId, limit]);

  const items = useMemo(() => {
    const all = draftFeed([...history, ...live], filter);
    return limit === undefined ? all : all.slice(0, limit);
  }, [history, live, filter, limit]);

  async function showMore() {
    const oldest =
      history.length > 0 ? Math.min(...history.map((e) => e.seq)) : null;
    if (oldest === null) return;
    setLoading(true);
    const older = await loadDraftEvents(leagueId, oldest, FEED_PAGE);
    setHistory((h) => [...h, ...older]);
    setMore(older.length === FEED_PAGE);
    setLoading(false);
  }

  return (
    <div className={styles.feed}>
      {limit === undefined && groups.length > 1 ? (
        <Select
          label="Show"
          value={String(filter)}
          onChange={(e) =>
            setFilter(e.target.value === "all" ? "all" : Number(e.target.value))
          }
          options={[
            { value: "all", label: "All groups" },
            ...groups.map((g) => ({ value: String(g), label: `Group ${g}` })),
          ]}
        />
      ) : null}
      {items.length === 0 ? (
        <p className={styles.empty}>No draft activity yet.</p>
      ) : (
        <ol
          className={large ? styles.listLarge : styles.list}
          aria-label="Draft feed"
        >
          {items.map((item) => (
            <li key={item.seq} className={styles.item}>
              <span className={styles.text}>{item.text}</span>
              {large ? null : (
                <span className={styles.time}>
                  <LocalTime iso={item.at} />
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {limit === undefined && more && history.length > 0 ? (
        <div>
          <Button variant="secondary" loading={loading} onClick={showMore}>
            Show more
          </Button>
        </div>
      ) : null}
    </div>
  );
}
