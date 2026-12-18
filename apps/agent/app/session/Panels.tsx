"use client";

import { useState } from "react";
import { appliedChanges, canUndo, diffHunks, diffStats, paths, unifiedDiff, type Action, type FileChange, type SessionState } from "@keystone-ui/agent-core";
import { Badge, Button, DiffView, Textarea } from "@keystone-ui/ui";
import styles from "./session.module.css";

/** A check that draws itself in when its step completes; the ring around it is CSS. */
const CHECK = (
  <svg viewBox="0 0 16 16" className={styles.check}>
    <path d="M4 8.5l2.5 2.5 5.5-6" />
  </svg>
);
const SPOKEN = { done: "Done", in_progress: "In progress", pending: "To do" } as const;

/** The agent's plan as a checklist. In plan-first, it's also where the user approves it. */
export function PlanPanel({ state, dispatch }: { state: SessionState; dispatch: (a: Action) => void }) {
  const [feedback, setFeedback] = useState("");
  if (!state.plan) return null;
  const awaiting = !state.planApproved && state.status === "waiting";
  const done = state.plan.filter((step) => step.status === "done").length;
  const total = state.plan.length;

  return (
    <section className={styles.plan} aria-labelledby="plan-heading" data-plan data-awaiting={awaiting || undefined}>
      <div className={styles.planHeader}>
        <h2 id="plan-heading" className={styles.panelTitle}>
          Plan
        </h2>
        {awaiting ? (
          <Badge tone="accent">Waiting for your approval</Badge>
        ) : (
          <span className={styles.planCount}>
            {done} of {total} done
          </span>
        )}
      </div>
      {/* The count above says it in words; the bar shows it at a glance. */}
      <div className={styles.meter} aria-hidden="true">
        <span style={{ "--done": total ? done / total : 0 } as React.CSSProperties} data-complete={(total > 0 && done === total) || undefined} />
      </div>
      <ol className={styles.steps}>
        {state.plan.map((step, i) => (
          <li key={i} className={styles.step} data-status={step.status}>
            <span className={styles.stepMark} aria-hidden="true">
              {step.status === "done" && CHECK}
            </span>
            <span>
              <span className={styles.visuallyHidden}>{SPOKEN[step.status]}: </span>
              {step.title}
            </span>
          </li>
        ))}
      </ol>
      {awaiting && (
        <form
          className={styles.planApprove}
          onSubmit={(event) => {
            event.preventDefault();
            dispatch({ type: "approve_plan", feedback: feedback.trim() || undefined });
          }}
        >
          <Textarea
            label="Anything to change? (optional)"
            minRows={1}
            maxRows={4}
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            reserveMessageSpace={false}
          />
          <Button type="submit">Approve plan</Button>
        </form>
      )}
    </section>
  );
}

/** Approval "end": once the agent finishes, every change it made is reviewed here at once. */
export function ReviewPanel({ state, dispatch }: { state: SessionState; dispatch: (a: Action) => void }) {
  if (state.status !== "review") return null;
  const changes = appliedChanges(state).filter((i) => i.unreviewed);
  return (
    <section className={styles.review} aria-labelledby="review-heading">
      <h2 id="review-heading" className={styles.panelTitle}>
        Review {changes.length === 1 ? "1 change" : `${changes.length} changes`}
      </h2>
      <p className={styles.panelText}>The agent applied these while it worked. Undo any you don&apos;t want.</p>
      {changes.map((item) => (
        <DiffView
          key={item.id}
          path={item.change!.path}
          hunks={diffHunks(item.change!.before, item.change!.after)}
          actions={
            // Only the newest edit to a file: undoing an older one would wipe the newer ones too.
            canUndo(state, item.id) && (
              <Button size="sm" variant="ghost" onClick={() => dispatch({ type: "undo", id: item.id })}>
                Undo
              </Button>
            )
          }
        />
      ))}
      <div>
        <Button onClick={() => dispatch({ type: "review_done" })}>Keep the rest</Button>
      </div>
    </section>
  );
}

/** Every file that differs from where the session started, in path order. */
function sessionChanges(state: SessionState): FileChange[] {
  const all = [...new Set([...paths(state.baseline), ...paths(state.workspace)])].sort();
  return all
    .map((path) => ({ path, before: state.baseline[path] ?? null, after: state.workspace[path] ?? null }))
    .filter((c) => c.before !== c.after);
}

/** What the session did, once it's done: the files that changed, what happened to each edit, and the diff. */
export function SummaryPanel({ state }: { state: SessionState }) {
  if (state.status !== "done") return null;
  const changes = sessionChanges(state);
  const writes = state.items.filter((i) => i.type === "tool" && (i.name === "edit_file" || i.name === "create_file" || i.name === "delete_file"));
  const count = (status: string) => writes.filter((i) => i.type === "tool" && i.status === status).length;
  const outcomes = [
    [count("applied"), "kept"],
    [count("rejected"), "rejected"],
    [count("reverted"), "undone"],
  ].filter(([n]) => n) as [number, string][];
  const diff = changes.map((c) => unifiedDiff(c)).join("\n") + "\n";

  return (
    <section className={styles.summary} aria-labelledby="summary-heading">
      <h2 id="summary-heading" className={styles.panelTitle}>
        {changes.length === 0 ? "No files changed" : changes.length === 1 ? "1 file changed" : `${changes.length} files changed`}
      </h2>
      {changes.length > 0 && (
        <ul className={styles.summaryFiles}>
          {changes.map((c) => {
            const { added, removed } = diffStats(c);
            return (
              <li key={c.path}>
                <code>{c.path}</code>
                <span className={styles.summaryStats}>
                  <span className={styles.visuallyHidden}>, </span>
                  {added} added, {removed} removed
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {outcomes.length > 0 && (
        <p className={styles.panelText}>
          Edits: {outcomes.map(([n, label]) => `${n} ${label}`).join(", ")}.
        </p>
      )}
      {changes.length > 0 && (
        <div>
          <a className={styles.summaryDownload} href={`data:text/x-diff;charset=utf-8,${encodeURIComponent(diff)}`} download="changes.diff">
            Download the diff
          </a>
        </div>
      )}
    </section>
  );
}

/** The message box. While the agent works, what you type is queued as a note for its next step. */
export function Composer({ state, dispatch, stop }: { state: SessionState; dispatch: (a: Action) => void; stop: () => void }) {
  const [text, setText] = useState("");
  const working = state.status === "streaming" || state.status === "ready";
  const waiting = state.status === "waiting";

  const submit = () => {
    const value = text.trim();
    if (!value) return;
    dispatch(working || waiting ? { type: "note", text: value } : { type: "user_message", text: value });
    setText("");
  };

  const hint = working
    ? "The agent is working. Anything you send now reaches it with its next step."
    : waiting
      ? "Review the changes above, or add a note for the agent."
      : "Enter to send, Shift+Enter for a new line.";

  return (
    <form
      className={styles.composer}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <Textarea
        label="Message the agent"
        hideLabel
        placeholder={working || waiting ? "Add a note…" : "Ask for a change…"}
        hint={hint}
        minRows={1}
        maxRows={6}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div className={styles.composerActions}>
        {working || waiting ? (
          <Button variant="secondary" type="button" onClick={stop}>
            Stop
          </Button>
        ) : null}
        <Button type="submit" disabled={!text.trim()}>
          {working || waiting ? "Add note" : "Send"}
        </Button>
      </div>
    </form>
  );
}
