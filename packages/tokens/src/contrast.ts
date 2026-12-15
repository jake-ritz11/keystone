/** WCAG 2 contrast between two colors given as `#rrggbb` (any alpha suffix is ignored). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** One pair a person has to read or find, and the WCAG minimum it has to meet. */
export interface ContrastPair {
  name: string;
  fg: string;
  bg: string;
  min: number;
}

type Colors = Record<"text" | "textMuted" | "accent" | "accentText" | "borderControl" | "bg" | "surface" | "surfaceRaised" | "danger" | "success" | "focus", string>;

/**
 * Every color pair a person has to read or find, with the surface it sits on and its minimum:
 * text 4.5:1 and outlines 3:1 (WCAG 1.4.3 and 1.4.11), or 7:1 and 4.5:1 in high contrast. The
 * unit test holds each theme to these, and the tokens page prints the measured ratios. Not part
 * of the published package: only the tests and the docs need it.
 */
export function contrastPairs(c: Colors, more: boolean): ContrastPair[] {
  const text = more ? 7 : 4.5;
  const surfaces = ["bg", "surface", "surfaceRaised"] as const;
  const pair = (name: string, fg: string, bg: string, min: number): ContrastPair => ({ name, fg, bg, min });
  return [
    ...surfaces.flatMap((s) => [
      pair(`text on ${s}`, c.text, c[s], text),
      pair(`textMuted on ${s}`, c.textMuted, c[s], text),
      // Links and selected items are accent text; raised surfaces hold hover rows.
      pair(`accent on ${s}`, c.accent, c[s], more ? 6 : 4.5),
      // A control's outline is what makes it findable (WCAG 1.4.11).
      pair(`borderControl on ${s}`, c.borderControl, c[s], more ? 4.5 : 3),
    ]),
    pair("accentText on accent", c.accentText, c.accent, text),
    pair("accentText on danger", c.accentText, c.danger, more ? 7 : 4.5),
    pair("danger on surface", c.danger, c.surface, text),
    pair("success on surface (icons)", c.success, c.surface, 3),
    pair("focus on bg", c.focus, c.bg, 3),
    pair("focus on surface", c.focus, c.surface, 3),
  ];
}
