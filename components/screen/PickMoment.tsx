"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  playTurnTone,
  readSoundChoice,
  subscribeSound,
} from "@/components/draftRoom/sound";
import type { LeagueEvent } from "@/lib/events/types";
import {
  emptyMoments,
  pushMoments,
  tickMoments,
  type Moment,
} from "@/lib/screen/moments";
import { cx } from "@/components/ui/cx";
import styles from "./BigScreen.module.css";

const TICK_MS = 250;

/**
 * The big screen's bottom strip. Each new pick shows there as a card for a few
 * seconds, one after another (see `lib/screen/moments.ts`); otherwise it shows the
 * latest pick quietly. It has its own row, so it never covers a timer. Picks already in the first snapshot never show. Chimes on
 * each card when sound is on.
 */
export function PickMoment({
  events,
  fromSeq,
  quiet,
}: {
  events: readonly LeagueEvent[];
  fromSeq: number;
  /** Shown quietly when no card is up: the latest pick, as a sentence. */
  quiet: string | null;
}) {
  const latest = useRef(events);
  useEffect(() => {
    latest.current = events;
  }, [events]);
  const sound = useSyncExternalStore(
    subscribeSound,
    readSoundChoice,
    () => false,
  );
  const soundRef = useRef(sound);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);
  const [shown, setShown] = useState<Moment | null>(null);

  useEffect(() => {
    let state = emptyMoments(fromSeq);
    let current: number | null = null;
    const timer = setInterval(() => {
      state = tickMoments(pushMoments(state, latest.current), Date.now());
      const seq = state.showing?.moment.seq ?? null;
      if (seq !== current) {
        current = seq;
        setShown(state.showing?.moment ?? null);
        if (seq !== null && soundRef.current) playTurnTone();
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [fromSeq]);

  if (!shown) {
    return (
      <div className={styles.strip}>
        <p className={styles.stripQuiet}>
          {quiet ?? "Waiting for the next pick"}
        </p>
      </div>
    );
  }
  return (
    <div
      className={cx(styles.strip, styles.moment)}
      role="status"
      aria-live="polite"
      aria-label="Latest pick"
      key={shown.seq}
    >
      <div className={styles.momentWho}>
        {shown.group !== null ? (
          <p className={styles.momentGroup}>Group {shown.group}</p>
        ) : null}
        <p className={styles.momentName}>
          {shown.name} picked{shown.auto ? " (auto)" : ""}
        </p>
      </div>
      <p className={styles.momentText}>{`\u201c${shown.text}\u201d`}</p>
    </div>
  );
}
