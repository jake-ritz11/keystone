import Link from "next/link";
import { COMPONENTS } from "@keystone-ui/ui/docs";
import { checkSummary } from "./_docs/blocks";
import { CodeBlock } from "./_docs/CodeBlock";
import { AUDIT_OUTPUT, AUDIT_SAMPLE, EVAL } from "./_docs/claude";
import { components, REPO } from "./_docs/registry";
import { testingFor } from "./_docs/testing";
import { Response } from "./_examples/streaming-text/Response";

const AGENT_APP = "https://keystone-agent-phi.vercel.app";

/** Counts for the status summary, from the same sources as the table under it. */
function testingTotals() {
  const all = COMPONENTS.map((c) => testingFor(c.slug));
  const checks = all.flatMap((t) => t.checks);
  return {
    withSpecs: all.filter((t) => t.specs.length > 0).length,
    checks: checks.length,
    passing: checks.filter((c) => c.status === "pass").length,
    noChecks: all.filter((t) => t.checks.length === 0).length,
  };
}

export default function Overview() {
  const totals = testingTotals();
  return (
    <article className="doc">
      <header className="doc-header home-hero">
        <p className="home-eyebrow">Keystone · a design-engineering project by Jake Ritz</p>
        <h1>A React design system that Claude builds with, tested with a real screen reader</h1>
        <p className="lede">
          {COMPONENTS.length} components on two tiers of tokens, with high contrast. An MCP server lets Claude look up the
          kit and audit its own code against it. Behavior is tested in three browser engines, and NVDA runs in CI.
        </p>
        <ul className="cards home-routes" aria-label="Where to start">
          <li>
            <Link href="/writing/case-study" className="card">
              <span className="card-title">Reviewing the work</span>
              <span className="card-summary">The case study: the question, the decisions, what the tests prove and what they don&apos;t.</span>
            </Link>
          </li>
          <li>
            <Link href="#components" className="card">
              <span className="card-title">Using the kit</span>
              <span className="card-summary">Every component with its props, keyboard model and test status, and the tokens.</span>
            </Link>
          </li>
          <li>
            <Link href="#claude" className="card">
              <span className="card-title">Building with Claude</span>
              <span className="card-summary">The MCP server, what its audit catches, and what an eval found it changes.</span>
            </Link>
          </li>
        </ul>
      </header>

      <section className="doc-section" aria-labelledby="hear-it">
        <h2 id="hear-it">Streaming text a screen reader can follow</h2>
        <p>
          StreamingText announces a model&apos;s response a sentence at a time. Play it, then switch to <em>Live text</em> to
          compare the usual approach. The list is read from the live region itself.{" "}
          <Link href="/writing/streaming">The research behind it</Link>.
        </p>
        <h3>A response, and what a screen reader is given</h3>
        <div className="example-preview home-demo">
          <Response />
        </div>
      </section>

      <section className="doc-section" aria-labelledby="claude">
        <h2 id="claude">Building with Claude</h2>
        <p>
          The MCP server gives Claude three tools: <code>get_tokens</code>, <code>get_component</code> for a
          component&apos;s import, props and keyboard model, and <code>audit_component</code>, which checks a file against
          the rules. It is registered in the repository&apos;s <code>.mcp.json</code>, so Claude Code picks it up when it
          opens the folder.
        </p>
        <p>
          Without the server, an agent can read the same reference as Markdown: <a href="/llms.txt">llms.txt</a> lists
          every component and write-up, each page has a <code>.md</code> version, and{" "}
          <a href="/llms-full.txt">llms-full.txt</a> is all of it in one file.
        </p>
        <div className="home-audit">
          <div>
            <h3>A component Claude might write</h3>
            <div className="home-code">
              <CodeBlock code={AUDIT_SAMPLE} label="SaveCard.tsx" />
            </div>
          </div>
          <div>
            <h3>What audit_component returns</h3>
            <div className="home-code">
              <CodeBlock code={AUDIT_OUTPUT} label="Audit output" />
            </div>
          </div>
        </div>
        <p>
          In an eval of 8 UI tasks, run {EVAL.runsPerCondition / 8} times each, Claude without the tools imported a
          component the kit doesn&apos;t have in {EVAL.inventedImports.without} of {EVAL.runsPerCondition} runs, and with
          them in {EVAL.inventedImports.with}. Use of the expected components rose from {EVAL.coverage.without}% to{" "}
          {EVAL.coverage.with}%. The eval doesn&apos;t say whether the interfaces were good.{" "}
          <Link href="/writing/evals">Method and results</Link>.
        </p>
        <p>
          The <a href={AGENT_APP}>agent app</a> is built with the kit: a coding agent&apos;s plan, tool calls, diffs and
          approvals, replayed without an API key.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="components">
        <h2 id="components">Components</h2>
        <ul className="cards">
          {components.map((c) => (
            <li key={c.href}>
              <Link href={c.href} className="card">
                <span className="card-title">{c.title}</span>
                <span className="card-summary">{c.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="tested">
        <h2 id="tested">How it&apos;s tested</h2>
        <dl className="home-status">
          <div>
            <dt>Behavior specs</dt>
            <dd>
              {totals.withSpecs} of {COMPONENTS.length} components
            </dd>
          </div>
          <div>
            <dt>Axe</dt>
            <dd>Every page, in four themes</dd>
          </div>
          <div>
            <dt>NVDA checks passing</dt>
            <dd>
              {totals.passing} of {totals.checks}
            </dd>
          </div>
          <div>
            <dt>No screen-reader check yet</dt>
            <dd>{totals.noChecks} components</dd>
          </div>
        </dl>
        <p>
          The behavior specs and NVDA results are read from the tests and the{" "}
          <Link href="/writing/screen-reader-checklist">screen-reader checklist</Link> when the site builds, so these
          numbers cannot claim more than they show.
        </p>
        <details className="home-table">
          <summary>Testing for each component</summary>
          <div className="table-scroll" role="region" aria-label="Testing by component" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Component</th>
                  <th scope="col">Behavior specs</th>
                  <th scope="col">Screen reader</th>
                </tr>
              </thead>
              <tbody>
                {COMPONENTS.map((c) => {
                  const { specs, checks } = testingFor(c.slug);
                  return (
                    <tr key={c.slug}>
                      <th scope="row">
                        <Link href={`/components/${c.slug}`}>{c.name}</Link>
                      </th>
                      <td>{specs.length ? specs.join(", ") : "None yet"}</td>
                      <td>{checkSummary(checks)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="doc-section" aria-labelledby="principles">
        <h2 id="principles">Principles</h2>
        <ul className="principles">
          <li>
            <h3>Tokens only</h3>
            <p>
              Every color, space, radius, font and duration is a <code>--ks-*</code> variable. An
              audit fails the build on a raw hex value or off-scale spacing.
            </p>
          </li>
          <li>
            <h3>Platform first</h3>
            <p>
              Dialog is a <code>&lt;dialog&gt;</code>, Menu and Tooltip are popovers, and Select is a
              select. Keystone adds the keyboard models, controlled state and announcements that the browser
              leaves out.
            </p>
          </li>
          <li>
            <h3>Tested in real browsers</h3>
            <p>
              On every push, keyboard, focus and ARIA behavior is tested with Playwright in Chromium, WebKit
              and Firefox, and every example is compared against screenshots in both themes. Screen-reader coverage is partial; the summary above says how far.
            </p>
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="more">
        <h2 id="more">More</h2>
        <ul className="notes">
          <li>
            <Link href="/tokens">Tokens</Link> shows the full scale in both themes.
          </li>
          <li>
            <Link href="/writing/decisions">Decisions</Link> explains why it is built this way, what broke,
            and what the tests do and do not prove. <Link href="/writing">Writing</Link> has more.
          </li>
          <li>
            <a href={REPO}>Source on GitHub</a>, MIT licensed.
          </li>
        </ul>
      </section>
    </article>
  );
}
