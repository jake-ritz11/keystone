# Demo video script

About 2 minutes 40 seconds and roughly 390 words of narration, at a calm 150 words a minute.
Each section is recorded on its own, so a mistake costs one take, not the whole video. Every
screen is on the deployed sites, so nothing needs to run locally.

- Agent app: https://keystone-agent-phi.vercel.app
- Docs: https://keystone-docs-green.vercel.app

## Before recording

- Use a fresh browser profile, or a private window, so no saved theme or study consent shows.
  Hide the bookmarks bar and extensions.
- Set the window to 1440 × 900 with the browser at 125% zoom, so the text is readable on a phone.
- Use the light theme for the agent app and dark for the docs. The switch shows both themes
  without saying so.
- Keep reduced motion off. The motion is part of the demo.
- Turn on cursor highlighting in the recorder (OBS, or Windows' Clipbox) and turn off
  notifications.
- Click deliberately and pause about a second after each click, so the cut has room.
- Narration is recorded separately over the footage, which is easier than talking while
  clicking.

## 1. Open: 0:00–0:12

**Screen:** The agent app mid-session on "Fix the broken link": the plan checklist ticking, a
read folding into a line.

> I'm Jake. This is Keystone: a React design system, and an interface for working with a coding
> agent that's built entirely from it. I'll show the agent first, then how it's tested, then how
> Claude uses the system.

## 2. The agent: 0:12–1:15

**Screen:** Start screen. Point the cursor at "The site it works on", then at the three choices.

> You pick a task on a small marketing site. The three settings are the open design questions:
> whether the agent plans first, how much of its work you see, and how you approve its edits.

**Screen:** Leave the defaults (Act at once, Timeline, Approve each edit) and click "Fix the
broken link". Let it run until the diff is waiting.

> The badge says Replay: this is a recorded session, so it runs with no API key. The agent's side
> is fixed, but the approvals are real. Live mode runs Claude itself.

**Screen:** Hover over the diff, then click **Approve**. In the preview, click **Before**, then
**Now**.

> Nothing changes until I approve, and the preview shows the site before and after the edit.

**Screen:** The summary appears. Scroll up to the message, open **Checkpoint: 1 change since**,
click **Restore files to here**, and show the notice that takes focus.

> When it's done, there's a summary and the diff to download. Every message is a checkpoint, so I
> can put the files back. The conversation isn't rewritten: the edit shows as undone, and the
> agent is told.

**Screen:** Click **New task**. Set Planning to **Plan first** and Tool calls to **Outcomes
only**, start "Fix the pricing table on phones", and stop on the plan approval.

> Change the settings and the same work looks different: a plan to approve first, and only the
> outcomes. A study plan and logging are built in to compare these, and the study hasn't run yet.

## 3. Tested with a screen reader: 1:15–1:50

**Screen:** The docs home in dark. Under "Streaming text a screen reader can follow", click
**Play response** with **Sentences** selected, then again with **Live text**.

> An agent's reply streams in a few characters at a time. If the text itself is a live region, a
> screen reader gets dozens of updates. StreamingText hands it whole sentences instead: six
> announcements here, and the list shows exactly what it was given.

**Screen:** Open the Dialog page and scroll to **Screen-reader results**. Point at the "Reads
oddly" row (D3).

> NVDA runs in CI on every push. Each component page lists every check and what NVDA actually
> said, including the ones that read oddly and the ones I haven't run yet.

## 4. Claude building with it: 1:50–2:28

**Screen:** The docs home, section "Building with Claude". Show the SaveCard sample, then the
audit output beside it.

> An MCP server lets Claude look up the tokens and components, and audit its own code. Here, a
> clickable div and a hard-coded color both get caught, with the rule that explains each one.

**Screen:** Scroll to the eval figures.

> I measured whether the server changes what Claude builds. Without it, 20 of 24 runs imported a
> component that doesn't exist. With it, none did, and every run used the components a good
> answer needs.

*Optional B-roll (about 8 seconds, recorded locally):* Claude Code in the repo, asked to "add a
settings card using Keystone", calling `get_component` and then `audit_component`. Use it under
the first line of this section if the take is clean; otherwise skip it.

## 5. Close: 2:28–2:40

**Screen:** The README on GitHub, scrolled to the case study link.

> The case study covers the decisions, what broke, and what's still unproven. Everything's open
> source, and the links are below.

## Notes

- Keep the claims exactly as written: "20 of 24", "six announcements", "the study hasn't run
  yet". The case study can back up every one of them.
- Subtitles: export the narration as an .srt, since many people watch muted.
- Upload the video unlisted, and link it at the top of the README and the case study. A
  thumbnail of the checkpoint panel reads better than the start screen.
