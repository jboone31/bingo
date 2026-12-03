"use client";
import { useEffect, useRef, useState } from "react";
import { useServerNow } from "@/components/realtime/ServerClockProvider";

/** How often the time left updates. */
export const TICK_MS = 250;
/** Nudges wait a random 0 to this many ms after a deadline, so clients spread out. */
export const NUDGE_JITTER_MS = 1000;
/** A nudge that arrives before the server's deadline is retried, at most this often. */
export const MAX_NUDGES = 3;
/** Retry this long after the server's own deadline. */
const RETRY_AFTER_MS = 250;

/**
 * Milliseconds left until `deadline` in server time (null until mounted, so the server
 * render and hydration match). When it reaches zero, asks the server to settle the
 * league once per deadline, after a random pause, then calls `onNudged`. If the
 * server says its deadline has not passed yet (this browser's clock estimate ran
 * ahead), it nudges again just after the server's deadline, up to `MAX_NUDGES` times.
 * A null deadline counts nothing and nudges nothing.
 */
export function useCountdown(
  leagueId: string,
  deadline: string | null,
  onNudged?: () => void,
): number | null {
  const serverNow = useServerNow();
  const due = deadline === null ? null : new Date(deadline).getTime();
  // The time left is stored with the deadline it was measured against, so a new
  // deadline never borrows the old one's "zero" (which would nudge at once).
  const [reading, setReading] = useState<{ due: number; left: number } | null>(
    null,
  );
  const left = reading !== null && reading.due === due ? reading.left : null;
  const after = useRef(onNudged);
  useEffect(() => {
    after.current = onNudged;
  }, [onNudged]);

  useEffect(() => {
    if (due === null) return;
    const tick = () => setReading({ due, left: due - serverNow() });
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [due, serverNow]);

  // The pending nudge lives in a ref: the time left changes every tick, and an effect
  // cleanup on each tick would cancel a nudge whose random pause is longer than that.
  const nudged = useRef<string | null>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (deadline === null || due === null || left === null || left > 0) return;
    if (nudged.current === deadline) return;
    nudged.current = deadline;
    const nudge = (attempt: number) => {
      pending.current = null;
      void fetch(`/api/leagues/${leagueId}/draft/settle`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      })
        .then(async (res) => {
          const body = (await res.json().catch(() => ({}))) as {
            now?: unknown;
            picks?: unknown;
          };
          const serverAt = typeof body.now === "number" ? body.now : null;
          const early = body.picks === 0 && serverAt !== null && serverAt < due;
          if (early && attempt < MAX_NUDGES && nudged.current === deadline) {
            pending.current = setTimeout(
              () => nudge(attempt + 1),
              due - serverAt + RETRY_AFTER_MS,
            );
          }
        })
        .catch(() => undefined)
        .finally(() => after.current?.());
    };
    pending.current = setTimeout(
      () => nudge(1),
      Math.random() * NUDGE_JITTER_MS,
    );
  }, [left, deadline, due, leagueId]);
  useEffect(
    () => () => {
      if (pending.current !== null) clearTimeout(pending.current);
    },
    [],
  );

  return left;
}
