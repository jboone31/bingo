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
