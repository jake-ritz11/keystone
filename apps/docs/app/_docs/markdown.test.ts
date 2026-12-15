import assert from "node:assert/strict";
import { test } from "node:test";
import { describeComponent } from "../../../../packages/mcp/src/components.ts";
import { COMPONENTS } from "@keystone-ui/ui/docs";
import { componentMarkdown, llmsFull, llmsTxt, writingMarkdown } from "./markdown.ts";
import { SITE, WRITING } from "./registry.ts";

test("a component's Markdown is the MCP reference, then how it's tested", () => {
  const md = componentMarkdown("dialog")!;
  assert.ok(md.startsWith("# Dialog\n"));
  assert.ok(md.includes(describeComponent("Dialog")!.replace(/^## Dialog\n/, "")));
  assert.match(md, /## Testing\n- Behavior: .*dialog\.spec\.ts/);
  assert.match(md, /- Screen reader: \d+ of \d+ NVDA checks pass/);
  assert.equal(componentMarkdown("nothing"), undefined);
});

test("llms.txt links every component and write-up as Markdown, in the llmstxt.org shape", () => {
  const txt = llmsTxt();
  assert.match(txt, /^# Keystone\n\n> /);
  for (const c of COMPONENTS) assert.ok(txt.includes(`(${SITE}/components/${c.slug}.md)`), c.slug);
  for (const w of WRITING) assert.ok(txt.includes(`(${SITE}/writing/${w.slug}.md)`), w.slug);
});

test("llms-full.txt holds every file, and every write-up is the repository's own text", () => {
  const full = llmsFull();
  for (const c of COMPONENTS) assert.ok(full.includes(`# ${c.name}\n`), c.name);
  for (const w of WRITING) assert.ok(full.includes(writingMarkdown(w.slug)!), w.slug);
});
