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
import styles from "./BigScreen.module.css";

const TICK_MS = 250;

/**
 * Shows each new pick as a large card for a few seconds, one after another (see
 * `lib/screen/moments.ts`). Picks already in the first snapshot never show. Chimes on
 * each card when sound is on.
 */
export function PickMoment({
  events,
  fromSeq,
}: {
  events: readonly LeagueEvent[];
  fromSeq: number;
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

  if (!shown) return null;
  return (
    <div
      className={styles.moment}
      role="status"
      aria-live="polite"
      key={shown.seq}
    >
      {shown.group !== null ? (
        <p className={styles.momentGroup}>Group {shown.group}</p>
      ) : null}
      <p className={styles.momentName}>
        {shown.name} picked{shown.auto ? " (auto)" : ""}
      </p>
      <p className={styles.momentText}>{`\u201c${shown.text}\u201d`}</p>
    </div>
  );
}
