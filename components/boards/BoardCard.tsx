import { textSize } from "@/lib/boards/fit";
import { boardGrid, CENTER, positionOf } from "@/lib/boards/layout";
import type { BoardSquare } from "@/lib/boards/read";
import { cx } from "@/components/ui/cx";
import styles from "./BoardCard.module.css";

const COLUMNS = ["B", "I", "N", "G", "O"];

/**
 * A 5x5 board, styled like the downloadable image. Each cell shows the square (its
 * text steps down for long squares) and the round it was drafted in; the center is
 * the round-1 pick. A table, so rows and columns are announced. `owner` is the
 * caption ("Your board", "Sam's board").
 */
export function BoardCard({
  squares,
  owner,
  large = false,
}: {
  squares: readonly BoardSquare[];
  owner: string;
  /** The big screen's size. */
  large?: boolean;
}) {
  const grid = boardGrid(squares);
  return (
    <table className={cx(styles.board, large && styles.large)}>
      <caption className={styles.caption}>{owner}</caption>
      <thead>
        <tr>
          {COLUMNS.map((letter) => (
            <th key={letter} scope="col" className={styles.letter}>
              {letter}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {grid.map((row, r) => (
          <tr key={r}>
            {row.map((square, c) => {
              const center = positionOf(r, c) === CENTER;
              const size = textSize(square?.text ?? "");
              return (
                <td
                  key={c}
                  className={cx(styles.cell, center && styles.center)}
                >
                  <span className={cx(styles.text, styles[size])}>
                    {square?.text ?? ""}
                  </span>
                  {square ? (
                    <span className={styles.round}>
                      {center ? "Center · round 1" : `Round ${square.round}`}
                    </span>
                  ) : null}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
