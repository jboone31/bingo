"use client";
import { useState } from "react";
import { Select } from "@/components/ui/Select";
import { myPicks } from "@/lib/draftRoom/select";
import type { RoomSnapshot } from "@/lib/draftRoom/types";
import styles from "./DraftRoom.module.css";
import { GroupGrid } from "./GroupGrid";

/** My picks in round order, and a grid for any group (yours first). */
export function RoomPicks({
  state,
  viewerId,
}: {
  state: RoomSnapshot;
  viewerId: string;
}) {
  const [shown, setShown] = useState(
    state.myGroup ?? state.groups[0]?.number ?? 1,
  );
  const group = state.groups.find((g) => g.number === shown) ?? state.groups[0];
  const mine = myPicks(state, viewerId);
  const text = new Map(state.pool.map((s) => [s.id, s.text]));
  return (
    <div className={styles.stack}>
      <section aria-label="My picks">
        <h3 className={styles.subhead}>My picks ({mine.length} of 25)</h3>
        {mine.length === 0 ? (
          <p className={styles.muted}>No picks yet.</p>
        ) : (
          <ol className={styles.picks}>
            {mine.map((p) => (
              <li key={p.pickNumber}>
                Round {p.round}: {text.get(p.submissionId) ?? "?"}
                {p.auto ? <span className={styles.auto}> (auto)</span> : null}
              </li>
            ))}
          </ol>
        )}
      </section>
      {state.groups.length > 1 ? (
        <Select
          label="Show group"
          value={String(shown)}
          onChange={(e) => setShown(Number(e.target.value))}
          options={state.groups.map((g) => ({
            value: String(g.number),
            label:
              g.number === state.myGroup
                ? `Group ${g.number} (yours)`
                : `Group ${g.number}`,
          }))}
        />
      ) : null}
      {group ? (
        <GroupGrid state={state} group={group} viewerId={viewerId} />
      ) : null}
    </div>
  );
}
