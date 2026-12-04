"use client";
import Link from "next/link";
import { cx } from "@/components/ui/cx";
import { describeEvent } from "@/lib/events/describe";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { GroupGrid } from "@/components/draftRoom/GroupGrid";
import { useRoom } from "@/components/draftRoom/useRoom";
import {
  readSoundChoice,
  saveSoundChoice,
  subscribeSound,
  unlockAudio,
} from "@/components/draftRoom/sound";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import type { RoomSnapshot } from "@/lib/draftRoom/types";
import type { ScreenView } from "@/lib/screen/view";
import styles from "./BigScreen.module.css";
import { DraftFeed } from "./DraftFeed";
import { GroupColumn } from "./GroupColumn";
import { PickMoment } from "./PickMoment";
import { ScreenBoards } from "./ScreenBoards";
import { useWakeLock } from "./useWakeLock";

const CONNECTION = {
  live: { tone: "success", label: "Live" },
  offline: { tone: "danger", label: "Reconnecting" },
  connecting: { tone: "neutral", label: "Connecting" },
} as const;

const noSubscribe = () => () => {};
const canFullscreen = () =>
  typeof document !== "undefined" && document.fullscreenEnabled === true;

/**
 * The big screen: every group's clock and latest picks with a combined feed, or one
 * group full size, live from the room's snapshot and events. Each new pick shows as a
 * large card. When the draft is complete, it pages through the final grids.
 */
export function BigScreen({
  leagueId,
  leagueName,
  viewerId,
  initial,
  initialView,
}: {
  leagueId: string;
  leagueName: string;
  viewerId: string;
  initial: RoomSnapshot;
  initialView: ScreenView;
}) {
  const router = useRouter();
  const { state, connection, events, recheck } = useRoom(leagueId, initial);
  const [view, setView] = useState<ScreenView>(initialView);
  const [page, setPage] = useState(0);
  const [finalView, setFinalView] = useState<"boards" | "grids">("boards");
  const sound = useSyncExternalStore(
    subscribeSound,
    readSoundChoice,
    () => false,
  );
  const fullscreen = useSyncExternalStore(
    noSubscribe,
    canFullscreen,
    () => false,
  );
  useWakeLock();

  const numbers = state.groups.map((g) => g.number);
  const single = numbers.length === 1;
  const complete = state.status === "in_progress";
  const shownView: ScreenView = single ? numbers[0] : view;
  const status = CONNECTION[connection];
  const lastPick = [...events].reverse().find((e) => e.type === "pick_made");
  const latest = lastPick ? `Last: ${describeEvent(lastPick)}` : null;

  function choose(next: string) {
    const value: ScreenView = next === "all" ? "all" : Number(next);
    setView(value);
    router.replace(value === "all" ? "?" : `?group=${value}`, {
      scroll: false,
    });
  }

  return (
    <main className={cx(styles.screen, complete && styles.screenComplete)}>
      <header className={styles.top}>
        <div className={styles.title}>
          <h1 className={styles.league}>{leagueName}</h1>
          <p className={styles.view}>
            {complete
              ? "Final picks"
              : shownView === "all"
                ? "All groups"
                : `Group ${shownView}`}
          </p>
        </div>
        <div className={styles.controls}>
          <Badge tone={status.tone}>{status.label}</Badge>
          {complete ? (
            <>
              <Button
                variant={finalView === "boards" ? "primary" : "secondary"}
                aria-pressed={finalView === "boards"}
                onClick={() => setFinalView("boards")}
              >
                Boards
              </Button>
              <Button
                variant={finalView === "grids" ? "primary" : "secondary"}
                aria-pressed={finalView === "grids"}
                onClick={() => setFinalView("grids")}
              >
                Grids
              </Button>
              <Link href={`/leagues/${leagueId}/board`}>Boards are ready</Link>
            </>
          ) : null}
          {!single && !complete ? (
            <Select
              label="View"
              value={String(shownView)}
              onChange={(e) => choose(e.target.value)}
              options={[
                { value: "all", label: "All groups" },
                ...numbers.map((n) => ({
                  value: String(n),
                  label: `Group ${n}`,
                })),
              ]}
            />
          ) : null}
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={sound}
              onChange={(e) => {
                if (e.target.checked) unlockAudio();
                saveSoundChoice(e.target.checked);
              }}
            />
            Sound
          </label>
          {fullscreen ? (
            <Button
              variant="secondary"
              onClick={() =>
                document.fullscreenElement
                  ? void document.exitFullscreen()
                  : void document.documentElement.requestFullscreen()
              }
            >
              Fullscreen
            </Button>
          ) : null}
        </div>
      </header>

      <div className={styles.main}>
        {complete ? (
          <>
            {finalView === "boards" ? (
              <ScreenBoards
                leagueId={leagueId}
                players={state.groups.flatMap((g) => g.order)}
              />
            ) : (
              <section className={styles.complete} aria-label="Final picks">
                <div className={styles.controls}>
                  <p className={styles.onClock}>The draft is complete</p>
                  {state.groups.length > 1 ? (
                    <>
                      <Button
                        variant="secondary"
                        disabled={page === 0}
                        onClick={() => setPage(page - 1)}
                      >
                        Previous
                      </Button>
                      <span>
                        Group {state.groups[page]?.number} of{" "}
                        {state.groups.length}
                      </span>
                      <Button
                        variant="secondary"
                        disabled={page >= state.groups.length - 1}
                        onClick={() => setPage(page + 1)}
                      >
                        Next
                      </Button>
                    </>
                  ) : null}
                </div>
                <div className={styles.fit}>
                  {state.groups[page] ? (
                    <GroupGrid
                      state={state}
                      group={state.groups[page]}
                      viewerId={viewerId}
                      compact
                    />
                  ) : null}
                </div>
              </section>
            )}
          </>
        ) : shownView === "all" ? (
          <div className={styles.allGroups}>
            <div className={styles.columns}>
              {state.groups.map((g) => (
                <GroupColumn
                  key={g.number}
                  leagueId={leagueId}
                  state={state}
                  group={g}
                  recent={15}
                  size="column"
                  onNudged={recheck}
                />
              ))}
            </div>
            <section className={styles.feedPanel} aria-label="Latest">
              <h2 className={styles.label}>Latest</h2>
              <DraftFeed
                leagueId={leagueId}
                live={events}
                groups={numbers}
                limit={12}
                large
              />
            </section>
          </div>
        ) : (
          state.groups
            .filter((g) => g.number === shownView)
            .map((g) => (
              <GroupColumn
                key={g.number}
                leagueId={leagueId}
                state={state}
                group={g}
                recent={25}
                size="full"
                onNudged={recheck}
              />
            ))
        )}
      </div>
      {complete ? null : (
        <PickMoment events={events} fromSeq={initial.lastSeq} quiet={latest} />
      )}
    </main>
  );
}
