# Status and what's left (15 December 2026)

A working note for finishing the project. It isn't one of the published write-ups.

## Where it stands

Built, deployed and passing CI:

- **The kit.** 24 components on two tiers of tokens with high contrast, docs generated from the
  source, an MCP server with four tools, and a design-system audit.
- **The agent app.** Replays and live mode. Planning, visibility and approval are settings. It
  has a plan panel, diffs, approval, undo, checkpoints, a session summary, study consent and
  logging. Deployed with live mode on.
- **The docs site.** A rebuilt home page. Each component page has when to use it, its props,
  its keyboard model and every NVDA result. The tokens page shows measured contrast. There are
  13 write-ups, plus `llms.txt` and Markdown versions for agents.
- **Evidence.** 776 Playwright runs in Chromium and WebKit, with Firefox in CI. Axe runs in four
  themes. Screenshots are compared on Linux. 36 NVDA checks run automatically in CI. One eval:
  48 runs on claude-opus-5-5.
- **Write-ups.** The case study (updated for the redesign), decisions, the streaming research,
  the evals, the variants, the study plan, and the README with screenshots.
- **Redesign plan.** All six steps in [redesign-proposal.md](redesign-proposal.md) are done.

## Decided (17 December 2026)

- **Demo video:** skipped. The README and case study have no video.
- **Study:** option (b). It is presented as designed and instrumented, not run.
- **npm:** not published, and out of the roadmap. The `@keystone-ui` scope on npm belongs to
  another project, so publishing would need a rename.
- **`apps/*/AGENTS.md`:** in `.gitignore`.
- **Manual screen-reader checks:** not run. The 19 stay marked "Not run yet" on the component
  pages.
- **Longer live-mode runs:** dropped. Live mode keeps its one smoke test.

## What's left to call it finished


Ordered by how much a reviewer would notice it. The first three are the ones that matter.

1. **A demo video (2–3 minutes).** Do a task in the agent app (approve, undo, restore), switch a
   setting, then show the docs: a component page's NVDA results, and the MCP server catching an
   invented component. Link it at the top of the README and the case study. Needs you to record
   and narrate it; I can write the script and set up the screens.
2. **Decide what the study is.** It is built but has not run, and "untested" is the biggest gap in
   the case study. Either:
   - **(a)** run a small pilot: 3–5 people, one task each under two settings, with the logging
     that already exists, and write up what happened as a pilot, not as findings; or
   - **(b)** call it out of scope, and present it in the README and case study as a study that is
     designed and instrumented, ready to run.
3. **Close or label the manual screen-reader checks.** 19 of 55 checks have not been run: S2–S4,
   I3, I4, SE1–SE3, D2, D5, M5, T3–T5, TT2, TT3 and TO3–TO5. They are the ones automation can't
   do well (browse mode, hover, timing). Running them takes about an hour with NVDA on Windows.
   If they stay open, the component pages already say "Not run yet", which is honest.
4. **Decide about npm.** The roadmap says the packages will be published with changesets. Either
   publish 0.1.0 (the build, size budgets and consumer type check already exist), or take it out
   of the roadmap.
5. **Longer live-mode runs.** Live mode has had one smoke test against the real API. Two or three
   full tasks would back up the claim that it works. This costs a few dollars of API use, and
   you would run them, since the key is yours.
6. **Tidy the planning docs.** [redesign-proposal.md](redesign-proposal.md) has 4 research claims
   marked † that were never checked against their sources. Check them or cut them before anyone
   reads it closely. [phase-2-plan.md](phase-2-plan.md) may be out of date. The untracked
   `apps/*/AGENTS.md` files that Next generates can go in `.gitignore`.

## Left out on purpose (not needed to finish)

- A choice of approval mode at plan approval. It would mix the study's conditions.
- Pause and speed controls for replays. They need changes to how replays are delivered.
- VoiceOver and JAWS. The checklist lists them as manual.
- Open-state previews for every overlay, and click-to-copy on tokens.

## Suggested finish

Items 1, 2(b) and 6 are enough to call the project finished, in a session or two. Add 2(a) and
3 if there is a week to spare, because they turn the two biggest "not proven" lines into
evidence.
