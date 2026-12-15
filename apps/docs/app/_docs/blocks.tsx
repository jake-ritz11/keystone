import { readFileSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import type { ReactNode } from "react";
import { api, USAGE } from "@keystone-ui/ui/docs";
import { CodeBlock } from "./CodeBlock";
import { REPO } from "./registry";
import { testingFor, type CheckResult } from "./testing";

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function DocPage({
  title,
  lede,
  builtOn,
  source,
  children,
}: {
  title: string;
  lede: ReactNode;
  /** The platform feature it stands on, e.g. "the native <dialog> element". */
  builtOn?: ReactNode;
  /** Repo path of the component folder. */
  source?: string;
  children: ReactNode;
}) {
  return (
    <article className="doc">
      <header className="doc-header">
        <h1>{title}</h1>
        <p className="lede">{lede}</p>
        {(builtOn || source) && (
          <p className="doc-meta">
            {builtOn && <span>Built on {builtOn}</span>}
            {source && <a href={`${REPO}/tree/main/${source}`}>Source</a>}
          </p>
        )}
        {source?.startsWith("packages/ui/src/") && <Tested slug={source.split("/").at(-1)!} />}
      </header>
      {source?.startsWith("packages/ui/src/") && <WhenToUse slug={source.split("/").at(-1)!} />}
      {children}
      {source?.startsWith("packages/ui/src/") && <ScreenReaderResults slug={source.split("/").at(-1)!} />}
    </article>
  );
}

/** When the component is the right choice, and what to use when it isn't. Shared with the MCP server. */
function WhenToUse({ slug }: { slug: string }) {
  const usage = USAGE[slug];
  if (!usage) return null;
  return (
    <Section title="When to use">
      <dl className="usage">
        <div>
          <dt>Use it for</dt>
          <dd>{usage.use}</dd>
        </div>
        <div>
          <dt>Use something else when</dt>
          <dd>{usage.instead}</dd>
        </div>
      </dl>
    </Section>
  );
}

const RESULT: Record<CheckResult["status"], string> = {
  pass: "As expected",
  odd: "Reads oddly",
  broken: "Broken",
  unchecked: "Not run yet",
};

/** The checklist's notes are Markdown: code spans, and links to other write-ups. */
function inlineMarkdown(text: string): ReactNode {
  return text.split(/(`[^`]+`|\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    if (part.startsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\(([\w-]+)\.md(#[\w-]+)?\)$/.exec(part);
    if (link) return <Link key={i} href={`/writing/${link[2]}${link[3] ?? ""}`}>{link[1]}</Link>;
    return part;
  });
}

/**
 * Every screen-reader check for a component: what it asks, what NVDA should say, and what it was
 * heard saying. Read from the checklist at build time, so a page shows its oddities, not a count.
 */
function ScreenReaderResults({ slug }: { slug: string }) {
  const { checks, steps } = testingFor(slug);
  if (checks.length === 0) return null;
  return (
    <Section title="Screen-reader results">
      <p>
        Each check from the <Link href="/writing/screen-reader-checklist">screen-reader checklist</Link>, run with NVDA and
        Chrome. Automated checks run in CI; the rest are manual and some have not been done yet.
      </p>
      <ScrollTable label="Screen-reader results">
        <thead>
          <tr>
            <th scope="col">Check</th>
            <th scope="col">Do</th>
            <th scope="col">Expect</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((check) => {
            const step = steps.get(check.id);
            return (
              <tr key={check.id}>
                <th scope="row">{check.id}</th>
                <td>{step ? inlineMarkdown(step.action) : null}</td>
                <td>{step ? inlineMarkdown(step.expect) : null}</td>
                <td>
                  <span className="sr-result" data-status={check.status}>
                    {RESULT[check.status]}
                    {check.status !== "unchecked" && (check.automated ? ", automated" : ", by hand")}
                  </span>
                  {check.note && <span className="sr-note">{inlineMarkdown(check.note)}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </ScrollTable>
    </Section>
  );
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

/** How this component is tested, from the specs and the checklist themselves. */
function Tested({ slug }: { slug: string }) {
  const { specs, checks } = testingFor(slug);
  return (
    <dl className="doc-tested">
      <div>
        <dt>Behavior</dt>
        <dd>
          {specs.length === 0
            ? "No behavior spec yet"
            : specs.map((spec, i) => (
                <span key={spec}>
                  {i > 0 && ", "}
                  <a href={`${REPO}/blob/main/apps/docs/tests/${spec}`}>{spec}</a>
                </span>
              ))}
          {specs.length > 0 && <> in Chromium, WebKit and Firefox</>}
        </dd>
      </div>
      <div>
        <dt>Visual</dt>
        <dd>Every example screenshotted in light and dark</dd>
      </div>
      <div>
        <dt>Axe</dt>
        <dd>Light, dark, and both in high contrast</dd>
      </div>
      <div>
        <dt>Screen reader</dt>
        <dd>
          <a href="/writing/screen-reader-checklist#results">{checkSummary(checks)}</a>
        </dd>
      </div>
    </dl>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = slugify(title);
  return (
    <section className="doc-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

/**
 * A live example and the exact file that renders it. The code shown is read from disk at build
 * time, so it can't drift from what's on screen.
 */
export function Example({ title, file, children, note }: { title: string; file: string; children: ReactNode; note?: ReactNode }) {
  const code = readFileSync(join(process.cwd(), "app/_examples", file), "utf8").trimEnd();
  return (
    <div className="example">
      <h3>{title}</h3>
      {note && <p className="example-note">{note}</p>}
      <div className="example-preview">{children}</div>
      <details className="example-code">
        <summary>Show code</summary>
        <CodeBlock code={code} label={title} />
      </details>
    </div>
  );
}

function ScrollTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    // Focusable and named so a keyboard user can scroll a wide table on a narrow screen.
    <div className="table-scroll" role="region" aria-label={label} tabIndex={0}>
      <table>{children}</table>
    </div>
  );
}

/** JSDoc marks code with backticks; render those spans as code. */
function withCode(text: string): ReactNode {
  return text.split(/(`[^`]+`)/).map((part, i) => (part.startsWith("`") ? <code key={i}>{part.slice(1, -1)}</code> : part));
}

/** A default is code when it's a value ("md", false, []); prose ("the first enabled option") isn't. */
const isLiteral = (text: string) => !/\s|'/.test(text) || /^["[{]/.test(text);

export function PropsTables({ component }: { component: string }) {
  const entry = api[component];
  if (!entry) throw new Error(`No API docs for "${component}".`);
  return (
    <>
      {entry.parts.map((part) => (
        <div className="props" key={part.interface}>
          {entry.parts.length > 1 && <h3>{part.interface.replace(/Props$/, "")}</h3>}
          <ScrollTable label={`${part.interface} props`}>
            <thead>
              <tr>
                <th scope="col">Prop</th>
                <th scope="col">Type</th>
                <th scope="col">Default</th>
                <th scope="col">Description</th>
              </tr>
            </thead>
            <tbody>
              {part.props.map((prop) => (
                <tr key={prop.name}>
                  <th scope="row">
                    <code>{prop.name}</code>
                    {prop.required && <span className="required-tag">required</span>}
                  </th>
                  <td>
                    <code>{prop.type}</code>
                  </td>
                  <td>
                    {prop.default === undefined ? (
                      <span aria-label="none">–</span>
                    ) : isLiteral(prop.default) ? (
                      <code>{prop.default}</code>
                    ) : (
                      prop.default
                    )}
                  </td>
                  <td>{withCode(prop.description)}</td>
                </tr>
              ))}
            </tbody>
          </ScrollTable>
          {part.extends && <p className="props-extends">Also accepts {part.extends}.</p>}
          {part.note && <p className="props-extends">{part.note}</p>}
        </div>
      ))}
    </>
  );
}

export function KeyboardTable({ component }: { component: string }) {
  const keyboard = api[component]?.keyboard;
  if (!keyboard) return null;
  return (
    <ScrollTable label="Keyboard interactions">
      <thead>
        <tr>
          <th scope="col">Keys</th>
          <th scope="col">Action</th>
        </tr>
      </thead>
      <tbody>
        {keyboard.map((row, i) => (
          <tr key={i}>
            <th scope="row">
              {row.keys.split(", ").map((key, j) => (
                <span key={key}>
                  {j > 0 && " "}
                  <kbd>{key}</kbd>
                </span>
              ))}
            </th>
            <td>{row.action}</td>
          </tr>
        ))}
      </tbody>
    </ScrollTable>
  );
}

export function Notes({ items }: { items: ReactNode[] }) {
  return (
    <ul className="notes">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}
