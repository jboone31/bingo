import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { IMAGE_COLORS } from "./BoardImage";

/** The image cannot read CSS, so its colours are copied; keep them equal to the dark tokens. */
describe("board image colours", () => {
  it("match the dark theme in app/tokens.css", () => {
    const css = readFileSync(join(process.cwd(), "app", "tokens.css"), "utf8");
    const start = css.indexOf('[data-theme="dark"]');
    const block = css.slice(
      css.indexOf("{", start) + 1,
      css.indexOf("}", start),
    );
    const token = (name: string) =>
      new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`)
        .exec(block)?.[1]
        ?.toLowerCase();
    for (const [key, value] of Object.entries(IMAGE_COLORS)) {
      expect(token(key), key).toBe(value);
    }
  });
});
