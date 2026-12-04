import type { CSSProperties } from "react";
import { cx } from "@/components/ui/cx";
import { squareFont } from "@/lib/boards/fit";
import { boardGrid, CENTER, positionOf } from "@/lib/boards/layout";
import type { BoardSquare } from "@/lib/boards/read";
import styles from "./BigScreen.module.css";

const LETTERS = ["B", "I", "N", "G", "O"];

/**
 * A board for the big screen: a square sized to the space it is given, with the
 * squares as large as possible. Each square's text is sized to fit inside it (fitting
 * matters more than being readable at a glance); on a bigger screen it grows. The
 * center (the round-1 pick) is marked by its border.
 */
export function ScreenBoard({
  squares,
  owner,
}: {
  squares: readonly BoardSquare[];
  owner: string;
}) {
  const grid = boardGrid(squares);
  return (
    <div className={styles.board} role="table" aria-label={owner}>
      <div role="row" style={{ display: "contents" }}>
        {LETTERS.map((letter) => (
          <span key={letter} role="columnheader" className={styles.letter}>
            {letter}
          </span>
        ))}
      </div>
      {grid.map((row, r) => (
        <div key={r} role="row" style={{ display: "contents" }}>
          {row.map((square, c) => {
            const center = positionOf(r, c) === CENTER;
            const text = square?.text ?? "";
            return (
              <div
                key={c}
                role="cell"
                className={cx(styles.cell, center && styles.center)}
                aria-label={center ? `${text} (center, round 1)` : undefined}
              >
                <span
                  className={styles.cellText}
                  style={{ "--fit": squareFont(text) } as CSSProperties}
                >
                  {text}
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
