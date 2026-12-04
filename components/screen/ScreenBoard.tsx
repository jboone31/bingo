import { cx } from "@/components/ui/cx";
import { textSize } from "@/lib/boards/fit";
import { boardGrid, CENTER, positionOf } from "@/lib/boards/layout";
import type { BoardSquare } from "@/lib/boards/read";
import styles from "./BigScreen.module.css";

const LETTERS = ["B", "I", "N", "G", "O"];

/**
 * A board for the big screen: a square sized to the space it is given, so all 25
 * cells always show. Long squares get smaller text and are cut with an ellipsis.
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
            const size = textSize(square?.text ?? "");
            return (
              <div
                key={c}
                role="cell"
                className={cx(styles.cell, center && styles.center)}
              >
                <span className={cx(styles.cellText, styles[size])}>
                  {square?.text ?? ""}
                </span>
                {square ? (
                  <span className={styles.cellRound}>
                    {center ? "Center · round 1" : `Round ${square.round}`}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
