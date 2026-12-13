"use client";
import { useMemo, useState } from "react";
import { PoolFilterBar } from "@/components/pool/PoolFilterBar";
import { SubmissionList } from "@/components/pool/SubmissionList";
import { QueueToggle } from "@/components/queue/QueueToggle";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  filterPool,
  poolCategories,
  poolSubmitters,
} from "@/lib/draftRoom/filter";
import {
  availablePool,
  describeTaken,
  whereTaken,
} from "@/lib/draftRoom/select";
import type { RoomSnapshot, RoomSquare } from "@/lib/draftRoom/types";
import { DEFAULT_QUERY, type PoolQuery } from "@/lib/pool/query";
import styles from "./DraftRoom.module.css";

/** Rows shown at a time; "Show more" adds this many. */
export const PAGE_ROWS = 100;

/**
 * The pool in the draft room: squares still draftable in your group, filtered in the
 * browser with the pool page's rules. Each row has the queue button and Draft (on
 * your turn). "Include drafted squares" also lists the rest, marked with where they
 * went.
 */
export function RoomPool({
  leagueId,
  state,
  canDraft,
  onDraft,
  onQueued,
}: {
  leagueId: string;
  state: RoomSnapshot;
  canDraft: boolean;
  onDraft: (square: RoomSquare) => void;
  onQueued: (submissionId: string, queued: boolean) => void;
}) {
  const [query, setQuery] = useState<PoolQuery>(DEFAULT_QUERY);
  const [includeTaken, setIncludeTaken] = useState(false);
  const [limit, setLimit] = useState(PAGE_ROWS);

  const available = useMemo(() => availablePool(state), [state]);
  const availableIds = useMemo(
    () => new Set(available.map((s) => s.id)),
    [available],
  );
  const base = includeTaken ? state.pool : available;
  const rows = useMemo(() => filterPool(base, query), [base, query]);
  const categories = useMemo(() => {
    const named = poolCategories(base);
    const blank = base.filter((s) => s.category === "").length;
    return blank > 0
      ? [...named, { key: "", label: "Uncategorized", count: blank }]
      : named;
  }, [base]);
  const submitters = useMemo(() => poolSubmitters(base), [base]);
  const queued = useMemo(() => new Set(state.queue), [state.queue]);

  function apply(next: PoolQuery) {
    setQuery(next);
    setLimit(PAGE_ROWS);
  }

  return (
    <div className={styles.stack}>
      <PoolFilterBar
        basePath="#"
        query={query}
        categories={categories}
        submitters={submitters}
        onApply={apply}
      />
      <label className={styles.checkbox}>
        <input
          type="checkbox"
          checked={includeTaken}
          onChange={(e) => {
            setIncludeTaken(e.target.checked);
            setLimit(PAGE_ROWS);
          }}
        />
        Include drafted squares
      </label>
      <p className={styles.muted}>
        {rows.length} {rows.length === 1 ? "square" : "squares"}
        {includeTaken ? "" : " still available in your group"}
      </p>
      {rows.length === 0 ? (
        <EmptyState
          title="No squares match"
          message="Try another filter or search."
        />
      ) : (
        <>
          <SubmissionList
            leagueId={leagueId}
            items={rows.slice(0, limit)}
            canEdit={false}
            renderNote={(item) => {
              const taken = whereTaken(state, item.id);
              return taken.length > 0 ? (
                <p className={styles.taken}>{describeTaken(taken)}</p>
              ) : null;
            }}
            renderActions={(item) =>
              availableIds.has(item.id) ? (
                <>
                  <QueueToggle
                    leagueId={leagueId}
                    submissionId={item.id}
                    queued={queued.has(item.id)}
                    onChanged={(now) => onQueued(item.id, now)}
                  />
                  <Button
                    size="sm"
                    disabled={!canDraft}
                    aria-label={`Draft: ${item.text}`}
                    onClick={() => onDraft(item)}
                  >
                    Draft
                  </Button>
                </>
              ) : null
            }
          />
          {rows.length > limit ? (
            <div>
              <Button
                variant="secondary"
                onClick={() => setLimit(limit + PAGE_ROWS)}
              >
                Show more ({rows.length - limit} left)
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
