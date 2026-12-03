"use client";
import { useCallback, useState } from "react";
import { turnState } from "@/lib/draftRoom/select";
import type { RoomSnapshot, RoomSquare } from "@/lib/draftRoom/types";
import { DraftFeed } from "@/components/screen/DraftFeed";
import { ButtonLink } from "@/components/ui/Button";
import { DraftBanner } from "./DraftBanner";
import { DraftConfirm } from "./DraftConfirm";
import styles from "./DraftRoom.module.css";
import { RoomPicks } from "./RoomPicks";
import { RoomPool } from "./RoomPool";
import { RoomQueue } from "./RoomQueue";
import { useRoom } from "./useRoom";

type Tab = "pool" | "queue" | "picks" | "feed";
const TABS: { id: Tab; label: string }[] = [
  { id: "pool", label: "Pool" },
  { id: "queue", label: "Queue" },
  { id: "picks", label: "Picks" },
  { id: "feed", label: "Feed" },
];

/**
 * The draft room: the banner, then the pool beside the queue and picks. On phones the
 * three are tabs under the banner. Everything updates from live events.
 */
export function DraftRoom({
  leagueId,
  viewerId,
  initial,
}: {
  leagueId: string;
  viewerId: string;
  initial: RoomSnapshot;
}) {
  const { state, connection, events, recheck, resync, setQueue } = useRoom(
    leagueId,
    initial,
  );
  const [tab, setTab] = useState<Tab>("pool");
  const [confirming, setConfirming] = useState<RoomSquare | null>(null);
  const turn = turnState(state, viewerId);
  const canDraft = turn === "yours";
  const close = useCallback(() => setConfirming(null), []);

  const onQueued = (id: string, queued: boolean) =>
    setQueue(
      queued
        ? [...state.queue.filter((q) => q !== id), id]
        : state.queue.filter((q) => q !== id),
    );

  const label = (t: Tab) =>
    t === "queue"
      ? `Queue (${state.queue.length})`
      : TABS.find((x) => x.id === t)!.label;

  return (
    <div className={styles.room}>
      <div className={styles.top}>
        <div className={styles.toolbar}>
          <ButtonLink
            href={`/leagues/${leagueId}/screen`}
            variant="secondary"
            size="sm"
            newTab
          >
            Big screen
          </ButtonLink>
        </div>
        <DraftBanner
          leagueId={leagueId}
          state={state}
          viewerId={viewerId}
          connection={connection}
          onNudged={recheck}
        />
        <div className={styles.tabs} role="tablist" aria-label="Draft room">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              className={styles.tab}
              onClick={() => setTab(t.id)}
            >
              {label(t.id)}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.columns}>
        <section
          id="panel-pool"
          role="tabpanel"
          aria-labelledby="tab-pool"
          className={styles.panel}
          data-active={tab === "pool"}
        >
          <h2 className={styles.panelTitle} id="pool">
            Pool
          </h2>
          <RoomPool
            leagueId={leagueId}
            state={state}
            canDraft={canDraft}
            onDraft={setConfirming}
            onQueued={onQueued}
          />
        </section>
        <div className={styles.side}>
          <section
            id="panel-queue"
            role="tabpanel"
            aria-labelledby="tab-queue"
            className={styles.panel}
            data-active={tab === "queue"}
          >
            <h2 className={styles.panelTitle}>My queue</h2>
            <RoomQueue
              leagueId={leagueId}
              state={state}
              canDraft={canDraft}
              onDraft={setConfirming}
              onOrderChange={setQueue}
            />
          </section>
          <section
            id="panel-picks"
            role="tabpanel"
            aria-labelledby="tab-picks"
            className={styles.panel}
            data-active={tab === "picks"}
          >
            <h2 className={styles.panelTitle}>Picks</h2>
            <RoomPicks state={state} viewerId={viewerId} />
          </section>
          <section
            id="panel-feed"
            role="tabpanel"
            aria-labelledby="tab-feed"
            className={styles.panel}
            data-active={tab === "feed"}
          >
            <h2 className={styles.panelTitle}>Feed</h2>
            <DraftFeed
              leagueId={leagueId}
              live={events}
              groups={state.groups.map((g) => g.number)}
            />
          </section>
        </div>
      </div>
      <DraftConfirm
        leagueId={leagueId}
        state={state}
        viewerId={viewerId}
        square={confirming}
        onClose={close}
        resync={resync}
      />
    </div>
  );
}
