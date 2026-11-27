import type { ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { displayCategory, displaySubmitter } from "@/lib/pool/fields";
import type { SubmissionRow } from "@/lib/pool/read";
import styles from "./SubmissionList.module.css";
import { QueueToggle } from "@/components/queue/QueueToggle";
import { SubmissionActions } from "./SubmissionActions";

/**
 * The pool as cards, so it reads well at phone width. The admin gets Edit and
 * Delete on every row while the league is pre_draft.
 */
export function SubmissionList({
  leagueId,
  items,
  canEdit,
  queuedIds,
  renderActions,
  renderNote,
}: {
  leagueId: string;
  items: readonly SubmissionRow[];
  canEdit: boolean;
  /** When given, each row gets a queue button reflecting whether it is queued. */
  queuedIds?: ReadonlySet<string>;
  /** Replaces the row's buttons (the draft room's queue and Draft buttons). */
  renderActions?: (item: SubmissionRow) => ReactNode;
  /** A line under the row's details (the draft room's "taken by"). */
  renderNote?: (item: SubmissionRow) => ReactNode;
}) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item.id} className={styles.card}>
          <div className={styles.body}>
            <p className={styles.text}>{item.text}</p>
            <p className={styles.meta}>
              <span>by {displaySubmitter(item.submitter)}</span>
              <Badge tone={item.category ? "info" : "neutral"}>
                {displayCategory(item.category)}
              </Badge>
            </p>
            {renderNote ? renderNote(item) : null}
          </div>
          <div className={styles.controls}>
            {renderActions ? renderActions(item) : null}
            {!renderActions && queuedIds ? (
              <QueueToggle
                leagueId={leagueId}
                submissionId={item.id}
                queued={queuedIds.has(item.id)}
              />
            ) : null}
            {canEdit ? (
              <SubmissionActions leagueId={leagueId} submission={item} />
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
