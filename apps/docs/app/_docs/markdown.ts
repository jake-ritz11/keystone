/**
 * The docs as Markdown, for agents and anyone who'd rather read plain text: one file per component
 * and write-up, an llms.txt index (https://llmstxt.org) and the whole lot in one file. Component
 * files come from the same reference the MCP server returns, so the three can't disagree.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describeComponent } from "@keystone-ui/mcp/components";
import { COMPONENTS, USAGE } from "@keystone-ui/ui/docs";
import { REPO, SITE, WRITING } from "./registry.ts";
import { checkSummary, testingFor } from "./testing.ts";

const DOCS = join(process.cwd(), "..", "..", "docs");

/** A component's reference, its usage and how it's tested, as one Markdown file. */
export function componentMarkdown(slug: string): string | undefined {
  const entry = COMPONENTS.find((c) => c.slug === slug);
  if (!entry || !USAGE[slug]) return undefined;
  const reference = describeComponent(entry.name)!.replace(/^## /, "# ");
  const { specs, checks } = testingFor(slug);
  const tested = [
    "## Testing",
    `- Behavior: ${specs.length ? `${specs.join(", ")} in Chromium, WebKit and Firefox` : "no behavior spec yet"}`,
    "- Axe: light, dark, and both in high contrast",
    `- Screen reader: ${checkSummary(checks)}`,
  ].join("\n");
  return `${reference}\n\n${tested}\n\nPage: ${SITE}/components/${slug}\n`;
}

/** A write-up's Markdown as it's kept in the repository. */
export function writingMarkdown(slug: string): string | undefined {
  const writing = WRITING.find((w) => w.slug === slug);
  return writing && readFileSync(join(DOCS, writing.file), "utf8").replace(/\r\n/g, "\n");
}

/** The index an agent reads first: what this is, and where each part is as Markdown. */
export function llmsTxt(): string {
  return [
    "# Keystone",
    "",
    "> A token-driven React design system with an MCP server, so Claude can look up its components and audit code against its rules. Every component is tested in three browser engines, and with NVDA in CI where the checklist covers it.",
    "",
    'Components are exported from "@keystone-ui/ui" and styled only with `--ks-*` CSS variables from "@keystone-ui/tokens". Every component file below is the same reference the MCP server\'s get_component tool returns.',
    "",
    "## Components",
    "",
    ...COMPONENTS.map((c) => `- [${c.name}](${SITE}/components/${c.slug}.md): ${c.summary}`),
    "",
    "## Tokens",
    "",
    `- [tokens.json](${SITE}/tokens.json): every token in the W3C Design Tokens format, semantic colors as references to the palette`,
    "",
    "## Writing",
    "",
    ...WRITING.map((w) => `- [${w.title}](${SITE}/writing/${w.slug}.md): ${w.summary}`),
    "",
    "## Optional",
    "",
    `- [Everything in one file](${SITE}/llms-full.txt)`,
    `- [Source](${REPO}): the MCP server is in packages/mcp`,
    "",
  ].join("\n");
}

/** Every component file, then every write-up, in one file. */
export function llmsFull(): string {
  return [
    llmsTxt(),
    ...COMPONENTS.map((c) => componentMarkdown(c.slug)!),
    ...WRITING.map((w) => writingMarkdown(w.slug)!),
  ].join("\n\n---\n\n");
}
