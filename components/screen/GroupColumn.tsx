"use client";
import { useCountdown } from "@/components/draft/useCountdown";
import { formatClock } from "@/lib/draftRoom/alert";
import { describePick, playerOnClock } from "@/lib/draftRoom/select";
import type { RoomGroup, RoomSnapshot } from "@/lib/draftRoom/types";
import { cx } from "@/components/ui/cx";
import styles from "./BigScreen.module.css";

const noop = () => {};

/** One group on the big screen: its clock and latest picks. `size` sets the scale. */
export function GroupColumn({
  leagueId,
  state,
  group,
  recent,
  size,
  onNudged = noop,
}: {
  leagueId: string;
  state: RoomSnapshot;
  group: RoomGroup;
  recent: number;
  size: "column" | "full";
  /** After a nudge settles the league: read the new events now. */
  onNudged?: () => void;
}) {
  const running = !group.finished && state.status === "drafting";
  const left = useCountdown(
    leagueId,
    running ? group.deadline : null,
    onNudged,
  );
  const onClock = playerOnClock(group);
  const round = Math.min(
    25,
    Math.ceil(group.nextPick / Math.max(1, group.order.length)),
  );
  const latest = [...group.picks].reverse().slice(0, recent);
  return (
    <section
      className={cx(styles.group, size === "full" && styles.groupFull)}
      aria-label={`Group ${group.number}`}
    >
      <h2 className={styles.groupName}>Group {group.number}</h2>
      {group.finished ? (
        <p className={styles.onClock}>Finished</p>
      ) : (
        <>
          <p className={styles.where}>
            Round {round} · Pick {group.nextPick} of {group.totalPicks}
          </p>
          <p className={styles.label}>On the clock</p>
          <p className={styles.onClock}>{onClock?.name ?? "Nobody"}</p>
          <p className={styles.clock} role="timer" aria-live="off">
            {left === null ? "-:--" : formatClock(left)}
          </p>
        </>
      )}
      {latest.length > 0 ? (
        <ol
          className={styles.recent}
          aria-label={`Group ${group.number} latest picks`}
        >
          {latest.map((p) => (
            <li key={p.pickNumber}>
              <span className={styles.pickNo}>
                R{p.round}.{p.pickNumber}
              </span>{" "}
              {describePick(state, group, p)}
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.where}>No picks yet.</p>
      )}
    </section>
  );
}
