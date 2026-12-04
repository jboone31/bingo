/** Text size for a board square, by length: shared by the page and the image. */
export type TextSize = "lg" | "md" | "sm";

export function textSize(text: string): TextSize {
  const n = Array.from(text).length;
  if (n <= 40) return "lg";
  if (n <= 90) return "md";
  return "sm";
}

/** Cut to `max` characters, ending in an ellipsis when shortened. */
export function truncate(text: string, max: number): string {
  const chars = Array.from(text);
  if (chars.length <= max) return text;
  return `${chars
    .slice(0, Math.max(0, max - 1))
    .join("")
    .trimEnd()}\u2026`;
}

/**
 * Font size (px) and character cap for a square in the 1200 x 1400 board image, whose
 * cells leave about 179 x 138 px for text. Picks the largest size whose rough capacity
 * (with a margin for word wrap) holds the text; past the smallest, the text is cut.
 */
const IMAGE_STEPS: readonly { size: number; max: number }[] = [
  { size: 28, max: 34 },
  { size: 24, max: 48 },
  { size: 20, max: 70 },
  { size: 17, max: 98 },
  { size: 15, max: 125 },
];

export function imageText(text: string): { size: number; text: string } {
  const n = Array.from(text).length;
  const step =
    IMAGE_STEPS.find((s) => n <= s.max) ?? IMAGE_STEPS[IMAGE_STEPS.length - 1];
  return { size: step.size, text: truncate(text, step.max) };
}

/** Biggest text in a square, in `cqmin` (percent of the square's shorter side). */
export const SQUARE_FONT_MAX = 22;

/**
 * Font size for a square's text that fits inside the square, in `cqmin` units (so it
 * grows with the square). Two limits, whichever is smaller:
 * - the whole text must fit by area: about 112 / sqrt(characters), which fills about
 *   80% of the square and leaves the rest for word wrap (line height about 1.15);
 * - the longest word must fit on one line: about 100 / (0.58 x its length).
 * Capped at {@link SQUARE_FONT_MAX} so a one-word square is not enormous.
 */
export function squareFont(text: string): number {
  const chars = Math.max(1, Array.from(text.trim()).length);
  const longest = Math.max(
    1,
    ...text.split(/\s+/).map((word) => Array.from(word).length),
  );
  const byArea = 112 / Math.sqrt(chars);
  const byWord = 100 / (0.58 * longest);
  return Math.round(Math.min(SQUARE_FONT_MAX, byArea, byWord) * 100) / 100;
}
