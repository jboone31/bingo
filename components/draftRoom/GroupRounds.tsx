import { cx } from "@/components/ui/cx";
import { groupRounds } from "@/lib/draftRoom/picks";
import type { RoomGroup, RoomSnapshot } from "@/lib/draftRoom/types";
import styles from "./DraftRoom.module.css";

/**
 * A group's draft as one block per round, for narrow screens where the table cannot
 * fit. Same facts as `GroupGrid`: who picked what, in pick order, and who is on the clock.
 */
export function GroupRounds({
  state,
  group,
  viewerId,
}: {
  state: RoomSnapshot;
  group: RoomGroup;
  viewerId: string;
}) {
  const text = new Map(state.pool.map((s) => [s.id, s.text]));
  const rounds = groupRounds(group);
  if (rounds.length === 0) return <p className={styles.muted}>No picks yet.</p>;
  return (
    <div className={styles.rounds}>
      {rounds.map(({ round, cells }) => (
        <section key={round} aria-label={`Round ${round}`}>
          <h4 className={styles.roundTitle}>Round {round}</h4>
          <ul className={styles.roundList}>
            {cells.map((cell) => (
              <li
                key={cell.player.userId}
                aria-current={cell.onClock ? "step" : undefined}
                className={cx(cell.onClock && styles.currentCell)}
              >
                <span
                  className={cx(cell.player.userId === viewerId && styles.me)}
                >
                  {cell.player.name}
                  {cell.player.userId === viewerId ? " (you)" : ""}
                </span>
                {": "}
                {cell.pick ? (
                  <>
                    {text.get(cell.pick.submissionId) ?? "?"}
                    {cell.pick.auto ? (
                      <span className={styles.auto}> (auto)</span>
                    ) : null}
                  </>
                ) : (
                  "On the clock"
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
