import { imageText, truncate } from "@/lib/boards/fit";
import { boardGrid, CENTER, positionOf } from "@/lib/boards/layout";

/**
 * The board as an image (rendered by `next/og` on the server). Satori supports inline
 * styles and flexbox only, so this cannot use CSS Modules or tokens. Its colours are
 * the dark theme's, copied here; `boardImage.test.ts` checks they still match
 * `app/tokens.css`.
 */
export const IMAGE_COLORS = {
  bg: "#0a0e1a",
  surface: "#121a2e",
  raised: "#1b2640",
  border: "#5b6e99",
  text: "#f4f7ff",
  muted: "#9fb0d0",
  accent: "#3d8bff",
} as const;

export const IMAGE_WIDTH = 1200;
export const IMAGE_HEIGHT = 1400;

const PAD = 48;
const GAP = 12;
const CELL_W = (IMAGE_WIDTH - 2 * PAD - 4 * GAP) / 5;
const CELL_H = 192;

export function BoardImage({
  leagueName,
  playerName,
  squares,
}: {
  leagueName: string;
  playerName: string;
  squares: readonly { position: number; round: number; text: string }[];
}) {
  const grid = boardGrid(squares);
  const c = IMAGE_COLORS;
  return (
    <div
      style={{
        width: IMAGE_WIDTH,
        height: IMAGE_HEIGHT,
        display: "flex",
        flexDirection: "column",
        padding: PAD,
        background: c.bg,
        color: c.text,
      }}
    >
      <div
        style={{ display: "flex", flexDirection: "column", marginBottom: 24 }}
      >
        <div
          style={{
            fontSize: 28,
            color: c.muted,
            textTransform: "uppercase",
            letterSpacing: 2,
          }}
        >
          {truncate(leagueName, 60)}
        </div>
        <div style={{ fontSize: 64, fontWeight: 700 }}>
          {truncate(playerName, 40)}
        </div>
      </div>
      <div style={{ display: "flex", gap: GAP, marginBottom: GAP }}>
        {["B", "I", "N", "G", "O"].map((letter) => (
          <div
            key={letter}
            style={{
              width: CELL_W,
              display: "flex",
              justifyContent: "center",
              fontSize: 52,
              fontWeight: 700,
              color: c.accent,
            }}
          >
            {letter}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: GAP }}>
        {grid.map((row, r) => (
          <div key={r} style={{ display: "flex", gap: GAP }}>
            {row.map((square, col) => {
              const center = positionOf(r, col) === CENTER;
              const fitted = imageText(square?.text ?? "");
              return (
                <div
                  key={col}
                  style={{
                    width: CELL_W,
                    height: CELL_H,
                    display: "flex",
                    flexDirection: "column",
                    padding: 14,
                    borderRadius: 14,
                    border: `${center ? 4 : 2}px solid ${center ? c.accent : c.border}`,
                    background: center ? c.raised : c.surface,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexGrow: 1,
                      overflow: "hidden",
                      fontSize: fitted.size,
                      lineHeight: 1.18,
                    }}
                  >
                    {fitted.text}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexShrink: 0,
                      marginTop: 6,
                      fontSize: 18,
                      color: center ? c.accent : c.muted,
                    }}
                  >
                    {square
                      ? center
                        ? "Center · round 1"
                        : `Round ${square.round}`
                      : ""}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          marginTop: "auto",
          justifyContent: "flex-end",
          fontSize: 22,
          color: c.muted,
        }}
      >
        Bingo Draft
      </div>
    </div>
  );
}
