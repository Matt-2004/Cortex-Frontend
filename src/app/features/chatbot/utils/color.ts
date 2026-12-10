/**
 * Helpers for the organization's widget colour, which is user input and so
 * can't be a design token: it is painted with inline styles in the preview.
 */

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * "#0af", "0AF" or "#00aaff" → "#00aaff". Anything else → null, so a
 * half-typed value never reaches a style.
 */
export function normalizeHex(value: string): string | null {
  const match = HEX.exec(value.trim());
  if (!match) return null;
  const digits =
    match[1].length === 3
      ? [...match[1]].map((digit) => digit + digit).join("")
      : match[1];
  return `#${digits.toLowerCase()}`;
}

/** WCAG relative luminance of a normalized "#rrggbb". */
function luminance(hex: string): number {
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

const contrast = (a: number, b: number) =>
  (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Luminance of --brand-ink (#12172a), the dark text option. */
const INK_LUMINANCE = luminance("#12172a");

/**
 * The text colour that reads best on `hex`: white, or the brand ink (as its
 * CSS variable, so the token stays the one source of the colour).
 */
export function readableTextOn(hex: string): string {
  const background = luminance(hex);
  return contrast(background, 1) >= contrast(background, INK_LUMINANCE)
    ? "#ffffff"
    : "var(--brand-ink)";
}
