import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { auditComponent } from "../../../../packages/mcp/src/tools.ts";
import { scoreAll } from "../../../../packages/evals/src/report.ts";
import { AUDIT_OUTPUT, AUDIT_SAMPLE, EVAL, EVAL_FILE } from "./claude.ts";

test("the home page's audit output is what audit_component returns", () => {
  assert.equal(auditComponent("SaveCard.tsx", AUDIT_SAMPLE).text, AUDIT_OUTPUT);
});

test("the home page's eval figures are what the results file scores", () => {
  const file = JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "..", "..", "packages", "evals", "results", EVAL_FILE), "utf8"));
  const scored = scoreAll(file.results);
  for (const [key, condition] of [["without", "baseline"], ["with", "mcp"]] as const) {
    const runs = scored.filter((r) => r.condition === condition);
    assert.equal(runs.length, EVAL.runsPerCondition);
    assert.equal(runs.filter((r) => r.score.unknownImports.length > 0).length, EVAL.inventedImports[key]);
    const coverage = runs.reduce((sum, r) => sum + r.score.coverage, 0) / runs.length;
    assert.equal(Math.round(coverage * 100), EVAL.coverage[key]);
  }
});
