# Does the MCP server help?

Keystone's MCP server exists so that Claude builds with the system rather than around it. Until
this eval, that was an assertion. This page describes how I test it, what each measure can and
cannot show, and the results.

## The comparison

Claude is given 8 ordinary UI tasks: a confirmation dialog, a notification settings panel, a
sign-up form, a page with tabs, a list of uploads with progress, a set of questions that expand,
a row with an overflow menu, and a status card with its own styles. Each task is small, and the
kit covers all of it, so the eval asks whether Claude reaches for the kit and follows its rules,
not whether it can do something the kit cannot.

Every task runs in two conditions:

- **Without the MCP tools.** The system prompt says the codebase uses Keystone, that components
  come from `@keystone-ui/ui` and that colors and spacing use `--ks-*` tokens. Claude can write
  files and finish, and nothing else.
- **With them.** The same prompt, plus one sentence naming the tools, and the server's
  `get_tokens`, `get_component` and `audit_component`. They are answered by the functions the
  server itself calls (`packages/mcp/src/tools.ts`), so the eval measures the server that Claude
  Code talks to, not a copy of it.

Everything else is held equal: the model (`claude-opus-5-5` by default), the effort level
(`medium`), the limit of 16 turns, and the tasks. The two conditions alternate within each task
and run, so that a change in the API over the hours a full run takes affects both alike. If the
API declines a request and re-runs it on a fallback model, the run is recorded and left out of
the scores, because it no longer measures the model under test.

## The measures

Every measure is computed from the files Claude wrote, with no model grading another model, so
two people scoring the same files get the same numbers.

| Measure | What it counts | What it misses |
| --- | --- | --- |
| Audit findings | The five rules of `npm run audit:ui`: raw colors, raw spacing, no `:focus-visible`, no reduced-motion fallback, a clickable `div` | Anything the audit's patterns do not match, such as a color set from JavaScript |
| Invented imports | Names imported from `@keystone-ui/ui` that it does not export | Nothing, for this narrow question |
| Invented props | Props on a Keystone component that it does not document and that are not DOM, ARIA or event attributes | Props passed by spreading an object; DOM attributes missing from the allowed list are reported as invented, so each one is checked by hand |
| Rebuilt elements | A native `<button>`, `<dialog>`, `<select>`, checkbox, tab or menu role, and so on, where the kit has a component | Whether the native element was a reasonable choice in context |
| Coverage | The share of the components a good answer uses (for the dialog task, Button and Dialog) | Whether they were used well |

None of these says whether the interface is good. They say whether it follows the system, which
is what the server is for. A run can score perfectly and still be a poor design.

## Running it

```bash
npm run eval -w packages/evals
npm run eval -w packages/evals -- --go --runs 3
npm run report -w packages/evals -- results/<file>.json
```

The first prints the plan and stops. With `--go` it runs 8 tasks, 2 conditions and 3 runs, which
is 48 runs, one at a time, and writes each to `packages/evals/results` as it finishes. The
harness itself is tested against a scripted model (`src/loop.test.ts` and `src/score.test.ts`),
which shows that it answers the tools with the server's text, keeps every file, stops at the
right time and scores what I meant it to score.

## Results

One full run on 15 December 2026: `claude-opus-5-5`, 8 tasks, 2 conditions, 3 runs each, 48
runs. All 48 finished and none fell back to another model, so all are scored. The raw files are
in [`packages/evals/results`](../packages/evals/results), and the tables come from
`npm run report` on that file.

| Measure | Without the MCP tools | With them |
| --- | --- | --- |
| Runs with no findings, invented imports or invented props | 4 of 24 | 24 of 24 |
| Runs importing a component the kit doesn't have | 20 of 24 | 0 of 24 |
| Runs passing a prop a component doesn't have | 3 of 24 | 0 of 24 |
| Native elements rebuilt where the kit has one (mean) | 0.3 | 0 |
| Expected components used (mean) | 67% | 100% |
| Audit findings per run (mean) | 0 | 0 |
| MCP tool calls per run (mean) | 0 | 5.0 |
| Input tokens per run (mean) | 673 | 25,157 |
| Output tokens per run (mean) | 1,916 | 2,527 |

Without the tools, Claude imported components that sound like a design system's but are not in
this one: `Modal`, `Card`, `Heading`, `Text`, `TextField`, `Radio`, `Avatar`, `Alert`,
`ProgressBar` and `IconButton`. The invented props were `Button.isDisabled`, the name another
library uses, and `MenuItem.icon` where Keystone's prop is `iconStart`. I checked each flagged
prop against the component's interface by hand. With the tools, every run used every expected
component and invented nothing.

The audit found nothing in either condition. The system prompt already says to use tokens, and
Claude did, so on this measure the tools made no difference.

The run cost about $4.60 at list prices: 620,000 input tokens and 107,000 output tokens. The
tools multiplied input per run by about 37, because the component reference is long, and none
of it was cached.

**What this shows and what it doesn't.** With the reference, Claude stopped guessing names. That
is a large, consistent difference on a narrow question. It says nothing about whether the
interfaces were good, three runs per task is a small sample, and one model at one effort level
was tested. Before the scores were final I found and fixed one scorer bug: props that a
component inherits from a shared interface, such as `Input`'s `label`, were counted as invented.
The fix has its own tests, and every figure above comes from the fixed scorer.

## Expectations, written before the first run

I expect the largest difference in invented props and coverage, because without the reference
Claude has to guess what Keystone's components are called and what they take. I expect a smaller
difference in audit findings, because the system prompt already says to use tokens, and Claude
follows instructions like that well. I expect the tools to cost more input tokens per run, since
the component reference is long, and I do not know whether the difference in findings will be
worth that cost.

How that held up: the difference in coverage was as large as I expected, and invented imports,
not props, were the largest difference. Audit findings did not differ at all. The cost was larger
than I guessed, which makes caching the reference the obvious next change.
