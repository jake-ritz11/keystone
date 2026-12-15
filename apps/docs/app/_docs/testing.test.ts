import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { CHECK_PREFIXES, expandIds, parseResults, parseSteps, prefixOf } from "./testing.ts";

const checklist = readFileSync(join(import.meta.dirname, "..", "..", "..", "..", "docs", "screen-reader-checklist.md"), "utf8");

test("expands ranges and lists of check IDs", () => {
  assert.deepEqual(expandIds("S2–S4"), ["S2", "S3", "S4"]);
  assert.deepEqual(expandIds("CB1, CB2"), ["CB1", "CB2"]);
  assert.deepEqual(expandIds("TO3–TO5"), ["TO3", "TO4", "TO5"]);
  assert.deepEqual(expandIds("D1"), ["D1"]);
});

test("reads status and how each check was run from the results table", () => {
  const results = parseResults(checklist);
  assert.ok(results.length > 20);
  assert.deepEqual(
    { ...results.find((r) => r.id === "T2"), note: undefined },
    { id: "T2", automated: true, status: "pass", note: undefined },
  );
  assert.equal(results.find((r) => r.id === "S3")?.status, "unchecked");
});

test("every check in the checklist belongs to a known component, and every check has a result", () => {
  const results = parseResults(checklist);
  const unknown = results.filter((r) => !(prefixOf(r.id) in CHECK_PREFIXES)).map((r) => r.id);
  assert.deepEqual(unknown, []);
  // Every check the script defines (the "| ID | Do | Expect |" tables) appears in the results.
  const script = checklist.slice(0, checklist.indexOf("## Results"));
  const defined = [...script.matchAll(/^\| ([A-Z]+\d+) \|/gm)].map((m) => m[1]!);
  const reported = new Set(results.map((r) => r.id));
  assert.deepEqual(defined.filter((id) => !reported.has(id)), []);
});

test("reads what each check found, and what each check asks for, so a component page can show both", () => {
  const results = parseResults(checklist);
  const d3 = results.find((r) => r.id === "D3")!;
  assert.equal(d3.status, "odd");
  assert.match(d3.note, /^The first Escape stays with NVDA/);
  assert.equal(results.find((r) => r.id === "D2")!.note, "");

  const steps = parseSteps(checklist);
  assert.deepEqual(steps.find((s) => s.id === "D3"), {
    id: "D3",
    action: "Press Escape",
    expect: '\'Dialog closes; "Edit profile, button" is announced again\''.slice(1, -1),
  });
  // Every result has the step it reports on.
  const ids = new Set(steps.map((s) => s.id));
  assert.deepEqual(results.filter((r) => !ids.has(r.id) && !r.id.startsWith("S")).map((r) => r.id), []);
});
