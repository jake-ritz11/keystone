# Redesign proposal (draft for review)

Based on four research passes in December 2026:
- coding-agent products: Claude Code, Cursor/Grok Build, Copilot coding agent, Codex, Devin,
  Jules, Replit, v0, Lovable, Bolt, Windsurf, Zed, Aider;
- design-system docs: Radix, React Aria, shadcn/ui, Base UI, Ark UI, Primer, Carbon, GOV.UK,
  Atlassian, Mantine, Geist, Spectrum;
- human-AI interaction guidance and research;
- portfolios and try-it demos: tldraw, Excalidraw, Emil Kowalski, Rauno Freiberg, Josh Comeau,
  Bartosz Ciechanowski, Maggie Appleton, Linear, Anthropic's engineering posts.

Research claims marked † come from a research agent's reading and have not yet been checked
against the source. Check them before citing any in public copy.

## What the research says, in four lines

1. **Show the product first.** Every strong example puts working UI on the first screen: React
   Aria, Radix, Mantine, tldraw and Excalidraw. Keystone's docs home is text and a list of links.
2. **Being open about gaps is rare and worth leading with.** Only GOV.UK ("Known issues") and
   Carbon (testing-status table) come close to Keystone's NVDA table, and that table is buried.
3. **For agents, both extremes fail.** A full action log is too much to follow. A hidden one
   hides stalls and errors (†"Why Johnny Can't Use Agents", 2025). Per-step approval gets
   rubber-stamped: Anthropic reports users accept 93% of permission prompts (†auto-mode post).
   The evidence favours summaries you can expand, always-visible errors, Stop, cheap
   verification and undo.
4. **Make AI-readiness visible.** Carbon, Primer, Mantine, Ark and Atlassian now give MCP and
   llms.txt their own section. Keystone has an MCP server and now has eval results, and today it
   gets half a sentence.

## Docs site

### Home (rebuild)
- **First screen:** a claim as the H1, not the name. Draft: "A design system Claude builds with,
  tested with a real screen reader." One line on who made it and why. Next to it, the live
  StreamingText demo with its screen-reader transcript, which no other system shows.
- **Three routes:** *Reviewing the work* (case study, research, decisions), *Using the kit*
  (components, tokens) and *Building with Claude* (MCP, eval).
- **Status summary**, Carbon-style: counts for behaviour, visual, axe and NVDA, with "7
  components have no screen-reader check yet" kept visible. Links to the full table.
- **"Building with Claude" section:** the three tools, a three-line setup, a real
  `audit_component` call and its output, and the eval headline (20 of 24 runs invented
  components without the tools, 0 of 24 with them).
- **Component cards with a small live preview** instead of a name and one line.
- Soften "Proven in browsers" to what the table supports.

### Component pages
- Show the open state: an inline, non-modal preview of Dialog, Popover and Menu, so nothing is
  hidden behind a click.
- Add **When to use / When not to use** and **Known issues**, with each NVDA result linked to what
  it found (GOV.UK).
- Keep one section order: Demo, When to use, Examples, Props, Keyboard, Accessibility and known
  issues, Source.
- Add a **Copy as Markdown / View .md** page action, generated from the same source as the props
  table.

### Tokens page
- **Print the measured contrast ratio** for each text/background pair in all four themes. The
  test already computes it, and no site reviewed shows measured values.
- Show the scales visually (spacing bars, type specimen, radius tiles) and add click-to-copy on
  variable names.
- Fix the sample text "Make the system the default". It repeats on every row and reads like a bug.

### AI-readable docs
- `llms.txt`, `llms-full.txt` and a tokens JSON endpoint, listed under "For agents".

## Agent app

### Start screen
- **Say what it is:** "A coding-agent interface built from Keystone. Pick a task to watch a
  recorded session; no key needed." Put the author and a case-study link in the header.
- **Show the sample site** next to the tasks, so the reader sees the starting state before the
  agent touches it.
- **One-click task cards** that show their variant settings, such as "Plan first · Summary ·
  Review each edit", editable inline. The variants are the thesis and shouldn't sit behind a menu.
- **A strip showing what a run contains:** plan, tool calls, diff, approval.
- Fix the copy that says replays "assume their edits get approved". Replays stop at Approve and
  Reject.

### Session view
- **A persistent "Recorded session" banner** with pause, speed and restart, like Stripe's
  test-mode banner. A replay must never look live.
- **Plan approval decides how edits are approved:** "Approve, and review each edit", "Approve,
  and apply automatically" or "Keep planning". This follows Claude Code's plan options.
- **Tool calls as milestones** by default, one row per plan step that expands to the raw calls.
  Repeated calls are grouped with a count. Errors and retries always show, even in Hidden.
- **A specific live status line** ("Editing index.html"), never a bare spinner. **Stop** is
  always visible.
- **Inline diff on the step that made it**, expanding to a full review with per-hunk keep and
  reject.
- **Checkpoint rows with Preview and Restore.** Restore reverts the files and keeps the
  conversation.
- **Approval prompts that differ by consequence**, naming the file and its effect, to slow
  rubber-stamping.
- **A task summary card at the end:** files changed, checks run, and a "Download diff" button.

### Study (changes to the plan, not the UI)
- Plant a defect in some replays and record whether it's caught. Time each approval. Ask
  preference separately: Buçinca et al. 2021† found that people prefer the designs that help
  them least.

## Order of work

1. **Quick fixes** (each under an hour): the replay copy, the tokens sample text, softening
   "Proven", and the agent start-screen sentence.
2. **Docs home rebuild:** first screen, routes, status summary, Claude section.
3. **Agent start screen:** sample-site preview, variant chips, run strip.
4. **Agent session view:** banner, milestones, plan-approval choice, checkpoints, summary card.
5. **Component pages and tokens:** open-state demos, known issues, contrast ratios, scales.
6. **AI-readable docs:** llms.txt and Markdown views.

Each step gets its own commits, Playwright coverage for new behaviour, both themes checked in the
browser, and refreshed visual baselines.
