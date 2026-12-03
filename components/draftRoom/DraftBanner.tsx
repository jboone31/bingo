"use client";
import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useCountdown } from "@/components/draft/useCountdown";
import { Badge } from "@/components/ui/Badge";
import { cx } from "@/components/ui/cx";
import { formatClock, isUrgent, titleFor } from "@/lib/draftRoom/alert";
import {
  describePick,
  latestInGroup,
  myGroupOf,
  playerOnClock,
  turnState,
} from "@/lib/draftRoom/select";
import type { RoomSnapshot } from "@/lib/draftRoom/types";
import type { Connection } from "@/lib/events/feed";
import styles from "./DraftRoom.module.css";
import {
  playTurnTone,
  readSoundChoice,
  saveSoundChoice,
  subscribeSound,
  unlockAudio,
} from "./sound";

const noop = () => {};
const BANNER_ID = "draft-banner";
const readTitle = () => document.title;
const writeTitle = (title: string) => {
  document.title = title;
};
const vibrate = () => {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function"
  ) {
    navigator.vibrate(200);
  }
};

const CONNECTION = {
  live: { tone: "success", label: "Live" },
  offline: { tone: "danger", label: "Reconnecting" },
  connecting: { tone: "neutral", label: "Connecting" },
} as const;

/**
 * The room's banner: your group's clock, who is on it, the latest pick, and a ticker
 * for the other groups. It scrolls with the page. On your turn it turns to the accent
 * style, a bar pinned to the top of the window flashes "Your pick" with the time left
 * (solid under reduced motion), the tab title counts down, and the phone vibrates and
 * the optional tone plays once per turn.
 */
export function DraftBanner({
  leagueId,
  state,
  viewerId,
  connection,
  onNudged = noop,
}: {
  leagueId: string;
  state: RoomSnapshot;
  viewerId: string;
  connection: Connection;
  /** After a nudge settles the league: read the new events now. */
  onNudged?: () => void;
}) {
  const group = myGroupOf(state);
  const turn = turnState(state, viewerId);
  const onClock = group ? playerOnClock(group) : null;
  const running =
    group !== null && !group.finished && state.status === "drafting";
  const msLeft = useCountdown(
    leagueId,
    running ? group.deadline : null,
    onNudged,
  );
  const urgent = isUrgent(turn, msLeft);

  // The title counts down on your turn; the page's own title comes back afterwards.
  const baseTitle = useRef<string | null>(null);
  useEffect(() => {
    if (baseTitle.current === null) baseTitle.current = readTitle();
    writeTitle(titleFor(turn, msLeft, baseTitle.current));
  }, [turn, msLeft]);
  useEffect(
    () => () => {
      if (baseTitle.current !== null) writeTitle(baseTitle.current);
    },
    [],
  );

  // Vibrate, and play the tone if chosen, once each time a turn of yours begins.
  const sound = useSyncExternalStore(
    subscribeSound,
    readSoundChoice,
    () => false,
  );
  const alerted = useRef<number | null>(null);
  const pickNumber = group?.nextPick ?? null;
  useEffect(() => {
    if (turn !== "yours" || pickNumber === null) return;
    if (alerted.current === pickNumber) return;
    alerted.current = pickNumber;
    vibrate();
    if (sound) playTurnTone();
  }, [turn, pickNumber, sound]);

  const latest = group ? latestInGroup(state, group.number) : null;
  const others = state.groups.filter((g) => g.number !== state.myGroup);
  const size = Math.max(1, group?.order.length ?? 1);
  const status = CONNECTION[connection];

  let headline = `${onClock?.name ?? "Nobody"} is on the clock`;
  if (turn === "complete") headline = "The draft is complete";
  else if (turn === "finished") headline = "Your group has finished";
  else if (turn === "yours") headline = "Your pick";

  const toBanner = () => {
    const el = document.getElementById(BANNER_ID);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    el?.focus({ preventScroll: true });
  };

  return (
    <>
      {turn === "yours" ? (
        <button
          type="button"
          className={cx(styles.turnBar, urgent && styles.turnBarUrgent)}
          onClick={toBanner}
          aria-label={`Your pick, ${msLeft === null ? "" : formatClock(msLeft)}. Go to the draft banner`}
        >
          <span>Your pick</span>
          <span aria-hidden="true">·</span>
          <span>{msLeft === null ? "-:--" : formatClock(msLeft)}</span>
        </button>
      ) : null}
      <section
        id={BANNER_ID}
        tabIndex={-1}
        className={cx(
          styles.banner,
          turn === "yours" && styles.yours,
          turn === "next" && styles.next,
          urgent && styles.urgent,
        )}
        aria-label="Draft status"
        data-turn={turn}
      >
        <div className={styles.bannerTop}>
          <p className={styles.where}>
            {group
              ? `Group ${group.number} · Round ${Math.min(25, Math.ceil(group.nextPick / size))} · Pick ${Math.min(group.nextPick, group.totalPicks)} of ${group.totalPicks}`
              : "Draft"}
          </p>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <div className={styles.bannerMain}>
          <p className={styles.headline} role="status" aria-live="polite">
            {headline}
          </p>
          {running ? (
            <p
              className={cx(styles.clock, urgent && styles.clockUrgent)}
              role="timer"
              aria-live="off"
            >
              {msLeft === null ? "-:--" : formatClock(msLeft)}
            </p>
          ) : null}
        </div>
        {turn === "next" ? (
          <p className={styles.upNext}>You&apos;re up next</p>
        ) : null}
        {turn === "complete" ? (
          <p className={styles.latest}>
            <Link href={`/leagues/${leagueId}/board`}>
              Boards are ready: see your board
            </Link>
          </p>
        ) : null}
        {group && latest ? (
          <p className={styles.latest}>
            Last: {describePick(state, group, latest)}
          </p>
        ) : null}
        {others.length > 0 ? (
          <ul className={styles.ticker} aria-label="Other groups">
            {others.map((g) => {
              const pick = latestInGroup(state, g.number);
              return (
                <li key={g.number}>
                  Group {g.number}:{" "}
                  {g.finished
                    ? "finished"
                    : pick
                      ? describePick(state, g, pick)
                      : "no picks yet"}
                </li>
              );
            })}
          </ul>
        ) : null}
        <label className={styles.sound}>
          <input
            type="checkbox"
            checked={sound}
            onChange={(e) => {
              if (e.target.checked) unlockAudio();
              saveSoundChoice(e.target.checked);
            }}
          />
          Sound on my turn
        </label>
      </section>
    </>
  );
}
