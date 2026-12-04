import { cx } from "@/components/ui/cx";
import { currentCell, groupGrid } from "@/lib/draftRoom/select";
import type { RoomGroup, RoomSnapshot } from "@/lib/draftRoom/types";
import styles from "./DraftRoom.module.css";

/** A group's draft as a table: rounds down, players across, in draft position order. */
export function GroupGrid({
  state,
  group,
  viewerId,
  compact = false,
}: {
  state: RoomSnapshot;
  group: RoomGroup;
  viewerId: string;
  /** The big screen: one line per pick, sized to fit the window. */
  compact?: boolean;
}) {
  const grid = groupGrid(group);
  const current = currentCell(group);
  const text = new Map(state.pool.map((s) => [s.id, s.text]));
  return (
    <div className={cx(styles.gridWrap, compact && styles.gridCompact)}>
      <table className={styles.grid}>
        <caption className={styles.muted}>Group {group.number}</caption>
        <thead>
          <tr>
            <th scope="col">Round</th>
            {group.order.map((p) => (
              <th
                key={p.userId}
                scope="col"
                className={cx(p.userId === viewerId && styles.me)}
              >
                {p.name}
                {p.userId === viewerId ? " (you)" : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row, r) => (
            <tr key={r}>
              <th scope="row">{r + 1}</th>
              {row.map((pick, c) => {
                const isCurrent =
                  current !== null && current[0] === r && current[1] === c;
                return (
                  <td
                    key={c}
                    className={cx(isCurrent && styles.currentCell)}
                    aria-current={isCurrent ? "step" : undefined}
                  >
                    {pick ? (
                      <>
                        {text.get(pick.submissionId) ?? "?"}
                        {pick.auto ? (
                          <span className={styles.auto}> (auto)</span>
                        ) : null}
                      </>
                    ) : isCurrent ? (
                      "On the clock"
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
