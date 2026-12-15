/**
 * What the home page shows of Claude working with the kit. Both are copied here so the page needs
 * nothing from the MCP or eval packages at build time, and claude.test.ts recomputes them from
 * those packages, so neither can drift from what the tool returns or what the eval found.
 */

/** A component with two problems the audit catches. */
export const AUDIT_SAMPLE = `export function SaveCard({ onSave }: { onSave: () => void }) {
  return (
    <div onClick={onSave} style={{ padding: "12px", color: "#6b7280" }}>
      Save draft
    </div>
  );
}
`;

/** What audit_component returns for it, word for word. */
export const AUDIT_OUTPUT = `SaveCard.tsx:3  [clickable-non-button] <div onClick> without a role
    rule: A div or span with onClick needs a role and keyboard handling; prefer <button>.
SaveCard.tsx:3  [hard-coded-color] color literal in an inline style
    rule: Colors come from --ks-color-* tokens, never hex, rgb() or hsl() literals, and never --ks-palette-* steps, which don't change with the theme or high contrast.`;

/** The eval's results file, and the figures the home page quotes from it. */
export const EVAL_FILE = "2026-12-15T05-28-03-774Z.json";
export const EVAL = {
  runsPerCondition: 24,
  inventedImports: { without: 20, with: 0 },
  coverage: { without: 67, with: 100 },
};
