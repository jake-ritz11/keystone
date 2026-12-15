/**
 * How each component is tested, read from the tests and the screen-reader checklist at build
 * time rather than written by hand, so a docs page can't claim coverage that doesn't exist.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(process.cwd(), "..", "..");

/** Which component each checklist ID prefix belongs to. "S" checks are the site, not a component. */
export const CHECK_PREFIXES: Record<string, string | null> = {
  S: null,
  I: "input",
  SE: "select",
  D: "dialog",
  M: "menu",
  T: "tabs",
  CB: "checkbox",
  SW: "switch",
  RG: "radio-group",
  SL: "slider",
  PR: "progress",
  TG: "toggle-group",
  PO: "popover",
  AC: "accordion",
  CM: "command-menu",
  TT: "tooltip",
  TO: "toast",
  ST: "streaming-text",
};

export type CheckStatus = "pass" | "odd" | "broken" | "unchecked";

export interface CheckResult {
  id: string;
  automated: boolean;
  status: CheckStatus;
  /** What NVDA was heard saying, or why it reads oddly; empty for a check not run yet. */
  note: string;
}

/** What a check asks a tester to do, and what they should hear. */
export interface CheckStep {
  id: string;
  action: string;
  expect: string;
}

const STATUS: Record<string, CheckStatus> = { "✅": "pass", "⚠️": "odd", "❌": "broken", "⬜": "unchecked" };

/** "S2–S4" or "CB1, CB2" as the IDs they name. */
export function expandIds(cell: string): string[] {
  return cell.split(",").flatMap((part) => {
    const range = /^([A-Z]+)(\d+)[–-]([A-Z]+)?(\d+)$/.exec(part.trim());
    if (!range) return [part.trim()];
    const [, prefix, from, , to] = range;
    return Array.from({ length: Number(to) - Number(from) + 1 }, (_, i) => `${prefix}${Number(from) + i}`);
  });
}

/** Every row of the checklist's results table. */
export function parseResults(markdown: string): CheckResult[] {
  const results = markdown.slice(markdown.indexOf("## Results"));
  return results
    .split("\n")
    .filter((line) => /^\| [A-Z]+\d/.test(line))
    .flatMap((line) => {
      const [ids = "", how = "", status = "", ...rest] = line.split("|").slice(1, -1).map((c) => c.trim());
      const note = rest.join("|").trim();
      return expandIds(ids).map((id) => ({ id, automated: how === "auto", status: STATUS[status] ?? "unchecked", note }));
    });
}

/** Every check's step and expected announcement, from the Checks section. */
export function parseSteps(markdown: string): CheckStep[] {
  const checks = markdown.slice(markdown.indexOf("## Checks"), markdown.indexOf("## Results"));
  return checks
    .split("\n")
    .filter((line) => /^\| [A-Z]+\d+ \|/.test(line))
    .map((line) => {
      const [id = "", action = "", ...rest] = line.split("|").slice(1, -1).map((c) => c.trim());
      return { id, action, expect: rest.join("|").trim() };
    });
}

export const prefixOf = (id: string) => /^[A-Z]+/.exec(id)?.[0] ?? "";

export interface Testing {
  /** Playwright spec files that open the component's page. */
  specs: string[];
  /** Its screen-reader checks, from the checklist. */
  checks: CheckResult[];
  /** What each of those checks asks for, by ID. */
  steps: Map<string, CheckStep>;
}

let cache: { specs: Map<string, string>; results: CheckResult[]; steps: CheckStep[] } | undefined;

function load() {
  if (cache) return cache;
  const dir = join(ROOT, "apps", "docs", "tests");
  const specs = new Map(
    readdirSync(dir)
      .filter((f) => f.endsWith(".spec.ts"))
      .map((f) => [f, readFileSync(join(dir, f), "utf8")]),
  );
  const checklist = readFileSync(join(ROOT, "docs", "screen-reader-checklist.md"), "utf8");
  cache = { specs, results: parseResults(checklist), steps: parseSteps(checklist) };
  return cache;
}

export function testingFor(slug: string): Testing {
  const { specs, results, steps } = load();
  const checks = results.filter((r) => CHECK_PREFIXES[prefixOf(r.id)] === slug);
  return {
    specs: [...specs].filter(([, text]) => text.includes(`/components/${slug}"`)).map(([file]) => file),
    checks,
    steps: new Map(steps.filter((s) => checks.some((c) => c.id === s.id)).map((s) => [s.id, s])),
  };
}

/** "2 of 3 pass, 1 reads oddly": a component's screen-reader checks, in words. */
export function checkSummary(checks: CheckResult[]): string {
  if (checks.length === 0) return "No screen-reader checks yet";
  const count = (status: CheckResult["status"]) => checks.filter((c) => c.status === status).length;
  const parts = [`${count("pass")} of ${checks.length} NVDA checks pass`];
  if (count("odd")) parts.push(`${count("odd")} ${count("odd") === 1 ? "reads" : "read"} oddly`);
  if (count("broken")) parts.push(`${count("broken")} broken`);
  if (count("unchecked")) parts.push(`${count("unchecked")} not run yet`);
  return parts.join(", ");
}
