"use client";
import { useRouter } from "next/navigation";
import { formatClock } from "@/lib/draftRoom/alert";
import styles from "./DraftSetup.module.css";
import { useCountdown } from "./useCountdown";

export { NUDGE_JITTER_MS, TICK_MS } from "./useCountdown";

/** `m:ss` for a number of milliseconds left (never negative). */
export const formatRemaining = formatClock;

/**
 * Time left until `deadline`, in server time. At zero this tab nudges settle once,
 * then reloads the page's data. The server render shows a placeholder.
 */
export function Countdown({
  leagueId,
  deadline,
}: {
  leagueId: string;
  deadline: string;
}) {
  const router = useRouter();
  const left = useCountdown(leagueId, deadline, () => router.refresh());
  return (
    <span className={styles.countdown} role="timer" aria-live="off">
      {left === null ? "-:--" : formatClock(left)}
    </span>
  );
}
