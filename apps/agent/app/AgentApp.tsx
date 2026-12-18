"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DEFAULT_VARIANT, liveTransport, REPLAYS, replayTransport, SAMPLE_SITE, SAMPLE_TASKS, type SampleTask, type Variant } from "@keystone-ui/agent-core";
import { Badge, Button, CommandMenu, SegmentedControl, Tooltip, type CommandItem } from "@keystone-ui/ui";
import { ThemeToggle } from "./ThemeToggle";
import { AgentSession } from "./session/AgentSession";
import { VariantChoices, VariantsDialog } from "./session/VariantsDialog";
import { Preview } from "./session/Workspace";
import { StudyButton } from "./study/StudyDialogs";
import { StudyProvider } from "./study/StudyProvider";
import styles from "./session/session.module.css";

/** The app shell: pick a task, then watch and steer the agent on it. */
export function AgentApp({ fast }: { fast: boolean }) {
  return (
    <StudyProvider>
      <Shell fast={fast} />
    </StudyProvider>
  );
}

function Shell({ fast }: { fast: boolean }) {
  const [task, setTask] = useState<SampleTask | null>(null);
  const [variant, setVariant] = useState<Variant>(DEFAULT_VARIANT);
  const [run, setRun] = useState(0);
  const [mode, setMode] = useState<"replay" | "live">("replay");
  const [server, setServer] = useState<{ live: boolean; model?: string } | null>(null);
  const [variantsOpen, setVariantsOpen] = useState(false);
  const [commandsOpen, setCommandsOpen] = useState(false);
  const [sessionCommands, setSessionCommands] = useState<CommandItem[]>([]);
  const onCommands = useCallback((items: CommandItem[]) => setSessionCommands(items), []);

  // Ctrl+K, or Command+K on a Mac, from anywhere.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !event.altKey) {
        event.preventDefault();
        setCommandsOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const start = (t: SampleTask) => {
    setTask(t);
    setRun((r) => r + 1);
  };
  const commands: CommandItem[] = [
    ...(task ? sessionCommands : []),
    ...(task
      ? [
          { id: "restart", group: "Session", label: "Restart this task", keywords: ["again", "rerun"], onSelect: () => setRun((r) => r + 1) },
          { id: "new", group: "Session", label: "New task", keywords: ["pick", "home"], onSelect: () => setTask(null) },
        ]
      : []),
    ...SAMPLE_TASKS.map((t) => ({
      id: `task-${t.id}`,
      group: "Start a task",
      label: t.title,
      keywords: t.prompt.split(/\s+/),
      disabled: mode === "replay" && !REPLAYS[t.id],
      onSelect: () => start(t),
    })),
    { id: "variants", group: "Study", label: "Change interaction variants", keywords: ["approval", "planning", "visibility"], onSelect: () => setVariantsOpen(true) },
  ];

  // Ask the server whether live mode is set up (it needs an API key there, never here).
  useEffect(() => {
    fetch("/api/turn")
      .then((r) => (r.ok ? r.json() : { live: false }))
      .then(setServer, () => setServer({ live: false }));
  }, []);

  // A fresh transport per session: replays are stateful (they serve turns in order).
  const transport = useMemo(() => {
    if (!task) return null;
    if (mode === "live") return liveTransport();
    const script = REPLAYS[task.id];
    return script ? replayTransport(script, fast ? { chunkDelay: 0, firstDelay: 0 } : {}) : null;
    // `run` restarts the transport for a new session on the same task.
  }, [task, fast, run, mode]);

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.title}>Keystone Agent</span>
          <Badge tone={mode === "live" ? "success" : "accent"}>{mode === "live" ? `Live · ${server?.model ?? "Claude"}` : "Replay"}</Badge>
        </div>
        <div className={styles.headerActions}>
          {!task && (
            <ModeSwitch mode={mode} live={server === null ? null : server.live} onChange={setMode} />
          )}
          {task && (
            <Button variant="ghost" size="sm" onClick={() => setTask(null)}>
              New task
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setCommandsOpen(true)} aria-keyshortcuts="Control+K Meta+K">
            Commands
          </Button>
          <StudyButton context={{ task: task?.id, variant }} />
          <VariantsDialog
            open={variantsOpen}
            onOpenChange={setVariantsOpen}
            variant={variant}
            onApply={(next) => {
              setVariant(next);
              setRun((r) => r + 1);
            }}
          />
          <ThemeToggle />
        </div>
      </header>
      <CommandMenu open={commandsOpen} onOpenChange={setCommandsOpen} items={commands} />
      <main className={styles.main}>
        {task && transport ? (
          <AgentSession key={`${task.id}-${run}`} task={task} variant={variant} transport={transport} mode={mode} onCommands={onCommands} onRestart={() => setRun((r) => r + 1)} />
        ) : (
          <TaskPicker mode={mode} onPick={start} variant={variant} onVariant={setVariant} />
        )}
      </main>
    </div>
  );
}

const MODE_TIP = {
  checking: "Checking whether live mode is set up…",
  on: "Live sessions call Claude and cost tokens.",
  off: "Live mode needs ANTHROPIC_API_KEY on the server.",
};

/**
 * Replay or live. Live is offered only when the server has a key; the tooltip says why. `live` is
 * null until the server has answered, which is not the same as no.
 */
function ModeSwitch({ mode, live, onChange }: { mode: "replay" | "live"; live: boolean | null; onChange: (m: "replay" | "live") => void }) {
  return (
    <Tooltip content={MODE_TIP[live === null ? "checking" : live ? "on" : "off"]}>
      <SegmentedControl
        aria-label="Mode"
        size="sm"
        value={mode}
        onValueChange={onChange}
        options={[
          { value: "replay", label: "Replay" },
          { value: "live", label: "Live", disabled: live !== true },
        ]}
      />
    </Tooltip>
  );
}

const DOCS = "https://keystone-docs-green.vercel.app";

/** What every session shows, in order, so the reader knows what they're about to watch. */
const RUN = ["The plan", "Tool calls", "Each edit as a diff", "Your approval", "The site, before and after"];

function TaskPicker({
  mode,
  onPick,
  variant,
  onVariant,
}: {
  mode: "replay" | "live";
  onPick: (task: SampleTask) => void;
  variant: Variant;
  onVariant: (v: Variant) => void;
}) {
  return (
    <div className={styles.picker}>
      <div className={styles.pickerMain}>
        <h1 className={styles.pickerTitle}>What should the agent work on?</h1>
        <p className={styles.panelText}>
          {mode === "live"
            ? "A coding-agent interface built from Keystone. The agent works on a small marketing site for a notes app, in a sandbox. Live sessions call Claude, so every run is different."
            : "A coding-agent interface built from Keystone. The agent works on a small marketing site for a notes app, in a sandbox. Replays are recorded sessions that need no API key: the agent's side is fixed, and you still approve or reject its edits."}
        </p>
        <ul className={styles.tasks}>
          {SAMPLE_TASKS.map((task, i) => {
            const available = mode === "live" || Boolean(REPLAYS[task.id]);
            return (
              <li key={task.id} style={{ "--i": i } as React.CSSProperties}>
                <button type="button" className={styles.task} disabled={!available} onClick={() => onPick(task)}>
                  <span className={styles.taskTitle}>{task.title}</span>
                  <span className={styles.taskPrompt}>{task.prompt}</span>
                  {!available && <Badge>Live mode only</Badge>}
                </button>
              </li>
            );
          })}
        </ul>
        <section className={styles.pickerSection} aria-labelledby="run-heading">
          <h2 id="run-heading" className={styles.pickerHeading}>
            What a session shows
          </h2>
          <ol className={styles.runStrip}>
            {RUN.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
        <section className={styles.pickerSection} aria-labelledby="how-heading">
          <h2 id="how-heading" className={styles.pickerHeading}>
            How the agent works with you
          </h2>
          <p className={styles.panelText}>
            Three open questions about working with an agent, each with more than one answer. Pick one of each before you start;
            the study compares them. <a href={`${DOCS}/writing/variants`}>Why these three</a>.
          </p>
          <VariantChoices variant={variant} onChange={onVariant} />
        </section>
      </div>
      <section className={styles.pickerSite} aria-labelledby="site-heading">
        <h2 id="site-heading" className={styles.pickerHeading}>
          The site it works on
        </h2>
        <Preview workspace={SAMPLE_SITE} />
      </section>
    </div>
  );
}
