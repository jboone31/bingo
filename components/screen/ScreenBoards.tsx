"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { BoardSquare } from "@/lib/boards/read";
import type { RoomPlayer } from "@/lib/draftRoom/types";
import styles from "./BigScreen.module.css";
import { loadBoard } from "./loadBoard";
import { ScreenBoard } from "./ScreenBoard";

/** Seconds between boards with Auto on. */
export const BOARD_SECONDS = 10;

/**
 * One player's board at a time, large, for a shared display. Previous and Next wrap
 * around; Auto (on by default) moves on every 10 seconds.
 */
export function ScreenBoards({
  leagueId,
  players,
}: {
  leagueId: string;
  players: readonly RoomPlayer[];
}) {
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  const [boards, setBoards] = useState<Record<string, BoardSquare[]>>({});
  const player = players[index % Math.max(1, players.length)];

  useEffect(() => {
    if (!player || boards[player.userId]) return;
    let cancelled = false;
    void loadBoard(leagueId, player.userId).then((squares) => {
      if (!cancelled) setBoards((b) => ({ ...b, [player.userId]: squares }));
    });
    return () => {
      cancelled = true;
    };
  }, [leagueId, player, boards]);

  useEffect(() => {
    if (!auto || players.length < 2) return;
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % players.length),
      BOARD_SECONDS * 1000,
    );
    return () => clearInterval(timer);
  }, [auto, players.length]);

  if (!player) return <p className={styles.where}>No boards.</p>;
  const squares = boards[player.userId];
  const step = (delta: number) =>
    setIndex((i) => (i + delta + players.length) % players.length);

  return (
    <section className={styles.complete} aria-label="Boards">
      <div className={styles.controls}>
        <p className={styles.boardName}>{player.name}</p>
        <Button
          variant="secondary"
          onClick={() => step(-1)}
          disabled={players.length < 2}
        >
          Previous
        </Button>
        <span>
          {index + 1} of {players.length}
        </span>
        <Button
          variant="secondary"
          onClick={() => step(1)}
          disabled={players.length < 2}
        >
          Next
        </Button>
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => setAuto(e.target.checked)}
          />
          Auto
        </label>
      </div>
      <div className={styles.fit}>
        {squares === undefined ? (
          <p className={styles.where}>Loading...</p>
        ) : squares.length === 0 ? (
          <p className={styles.where}>No board for this player.</p>
        ) : (
          <ScreenBoard
            squares={squares}
            owner={`${player.name}\u2019s board`}
          />
        )}
      </div>
    </section>
  );
}
