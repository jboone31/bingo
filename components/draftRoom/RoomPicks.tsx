"use client";
import { useState } from "react";
import { Select } from "@/components/ui/Select";
import {
  defaultChoice,
  pickChoices,
  playerRounds,
  resolveTarget,
} from "@/lib/draftRoom/picks";
import type { RoomSnapshot } from "@/lib/draftRoom/types";
import styles from "./DraftRoom.module.css";
import { GroupGrid } from "./GroupGrid";
import { GroupRounds } from "./GroupRounds";

/**
 * One thing at a time from one dropdown: your own picks (the default), another
 * player's, or everyone in a group. A group is a table on wide screens and one block
 * per round on narrow ones.
 */
export function RoomPicks({
  state,
  viewerId,
}: {
  state: RoomSnapshot;
  viewerId: string;
}) {
  const [choice, setChoice] = useState(() => defaultChoice(state));
  const fallback = defaultChoice(state);
  const target =
    resolveTarget(state, viewerId, choice) ??
    resolveTarget(state, viewerId, fallback);
  const value = resolveTarget(state, viewerId, choice) ? choice : fallback;
  const text = new Map(state.pool.map((s) => [s.id, s.text]));

  return (
    <div className={styles.stack}>
      <Select
        label="Show picks of"
        value={value}
        onChange={(e) => setChoice(e.target.value)}
        options={pickChoices(state, viewerId)}
      />
      {target?.kind === "player" ? (
        <PlayerPicks
          label={target.isYou ? "Your picks" : `${target.player.name}'s picks`}
          {...playerRounds(target.group, target.player.userId)}
          text={text}
        />
      ) : null}
      {target?.kind === "group" ? (
        <>
          <div className={styles.wideOnly}>
            <GroupGrid state={state} group={target.group} viewerId={viewerId} />
          </div>
          <div className={styles.narrowOnly}>
            <GroupRounds
              state={state}
              group={target.group}
              viewerId={viewerId}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}

function PlayerPicks({
  label,
  picks,
  clockRound,
  text,
}: {
  label: string;
  picks: readonly {
    pickNumber: number;
    round: number;
    submissionId: string;
    auto: boolean;
  }[];
  clockRound: number | null;
  text: ReadonlyMap<string, string>;
}) {
  return (
    <section aria-label={label}>
      <h3 className={styles.subhead}>
        {label} ({picks.length} of 25)
      </h3>
      {picks.length === 0 && clockRound === null ? (
        <p className={styles.muted}>No picks yet.</p>
      ) : (
        <ul className={styles.picks}>
          {picks.map((p) => (
            <li key={p.pickNumber}>
              Round {p.round}: {text.get(p.submissionId) ?? "?"}
              {p.auto ? <span className={styles.auto}> (auto)</span> : null}
            </li>
          ))}
          {clockRound !== null ? (
            <li aria-current="step" className={styles.currentCell}>
              Round {clockRound}: On the clock
            </li>
          ) : null}
        </ul>
      )}
    </section>
  );
}
