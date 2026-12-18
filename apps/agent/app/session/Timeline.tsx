"use client";

import { canRestore, canUndo, changesSince, type Action, type Item, type SessionState, type ToolItem } from "@keystone-ui/agent-core";
import { useEffect, useRef, useState } from "react";
import { Button, Disclosure, Shimmer, StreamingText } from "@keystone-ui/ui";
import { isWrite, summarize, describeTool } from "./describe";
import { useSessionLog } from "../study/SessionLog";
import { RichText } from "./RichText";
import { ToolRow } from "./ToolRow";
import styles from "./session.module.css";

type Row = Item | { type: "group"; id: string; items: ToolItem[] };

/**
 * The conversation. The visibility variant changes only what's drawn, never the state:
 * timeline shows every call, narrative folds reads into one line, outcomes shows only edits.
 */
export function Timeline({ state, dispatch }: { state: SessionState; dispatch: (a: Action) => void }) {
  const { visibility } = state.variant;
  const working = state.status === "streaming" || state.status === "ready";
  const rows: Row[] = [];

  for (const item of state.items) {
    const quiet = item.type === "tool" && !isWrite(item) && item.status !== "failed";
    if (visibility === "outcomes" && (quiet || item.type === "progress")) continue;
    if (visibility === "narrative" && item.type === "tool" && quiet) {
      const last = rows.at(-1);
      if (last?.type === "group") last.items.push(item);
      else rows.push({ type: "group", id: `group-${item.id}`, items: [item] });
      continue;
    }
    rows.push(item);
  }

  return (
    <ol className={styles.timeline} aria-label="Conversation">
      {rows.map((row, i) => (
        <li key={row.id} className={styles.entry} data-type={row.type}>
          <Entry row={row} live={working && i === rows.length - 1} state={state} dispatch={dispatch} />
        </li>
      ))}
    </ol>
  );
}

/** `live`: this is the newest row and the agent is still working on it. */
function Entry({ row, live, state, dispatch }: { row: Row; live: boolean; state: SessionState; dispatch: (a: Action) => void }) {
  const log = useSessionLog();
  switch (row.type) {
    case "user":
      return (
        <>
          <p className={styles.user}>{row.text}</p>
          {/* Under a message the agent hasn't started answering: queued, on its way, or failed. */}
          {row.delivery && (
            <p className={styles.delivery} data-delivery={row.delivery}>
              {DELIVERY[row.delivery]}
            </p>
          )}
          {canRestore(state, row.id) && <Checkpoint state={state} messageId={row.id} dispatch={dispatch} />}
        </>
      );
    case "text":
      return (
        <StreamingText className={styles.text} text={row.text} streaming={row.streaming}>
          <RichText text={row.text} />
        </StreamingText>
      );
    case "progress":
      return <Progress text={row.text} live={live} />;
    case "notice":
      return (
        // Focusable from script, so a restore can move focus to what it did.
        <p className={styles.notice} data-tone={row.tone} tabIndex={-1}>
          {row.text}
        </p>
      );
    case "group":
      return (
        <Disclosure summary={summarize(row.items)} onOpenChange={(open) => open && log({ kind: "expand", data: { tool: "group", count: row.items.length } })}>
          <ul className={styles.groupList}>
            {row.items.map((item) => (
              <li key={item.id}>{describeTool(item)}</li>
            ))}
          </ul>
        </Disclosure>
      );
    case "tool":
      return <ToolRow item={row} approval={state.variant.approval} undoable={canUndo(state, row.id)} dispatch={dispatch} />;
  }
}

const DELIVERY = {
  queued: "Queued. Goes with the agent's next step.",
  sending: "Sending…",
  // The Try again button sits in the status row, which covers a failed step with no message too.
  failed: "Not sent. Try again below.",
} as const;

/**
 * The files as they were when this message was sent. Opening it previews what restoring would
 * undo; restoring puts the files back and keeps the conversation, and the agent is told.
 */
function Checkpoint({ state, messageId, dispatch }: { state: SessionState; messageId: string; dispatch: (a: Action) => void }) {
  const changes = changesSince(state, messageId);
  const ref = useRef<HTMLDetailsElement>(null);
  const restore = () => {
    // The checkpoint goes away once there's nothing left to restore, so focus moves to the
    // notice that says what happened rather than falling back to the page.
    const list = ref.current?.closest("ol");
    dispatch({ type: "restore", id: messageId });
    requestAnimationFrame(() => list?.querySelector<HTMLElement>(":scope > li:last-child [data-tone]")?.focus());
  };
  const count = changes.length === 1 ? "1 change" : `${changes.length} changes`;
  return (
    <Disclosure ref={ref} className={styles.checkpoint} variant="plain" summary={`Checkpoint: ${count} since`}>
      <ul className={styles.checkpointList}>
        {changes.map((item) => (
          <li key={item.id}>
            {describeTool(item)}
            {item.stats && <span className={styles.checkpointStats}> +{item.stats.added} −{item.stats.removed}</span>}
          </li>
        ))}
      </ul>
      <p className={styles.checkpointText}>Restoring undoes {changes.length === 1 ? "it" : "them"}. The conversation stays, and the agent is told.</p>
      <Button size="sm" variant="secondary" onClick={restore}>
        Restore files to here
      </Button>
    </Disclosure>
  );
}

/**
 * A line of the agent's thinking, timed while it's the newest thing happening: "Thinking… 3s",
 * then "4s" once the agent moves on. The time is measured here, for display only; it isn't
 * session state, and a row that was never live shows no time.
 */
function Progress({ text, live }: { text: string; live: boolean }) {
  const started = useRef<number | null>(live ? Date.now() : null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!live || started.current === null) return;
    const tick = () => setSeconds(Math.floor((Date.now() - started.current!) / 1000));
    tick();
    const timer = setInterval(tick, 1000);
    return () => {
      clearInterval(timer);
      tick();
    };
  }, [live]);

  return (
    <p className={styles.progress}>
      <Shimmer active={live}>{text || (live ? "Thinking…" : "Thought")}</Shimmer>
      {started.current !== null && (seconds > 0 || !live) && (
        <span className={styles.elapsed}>
          <span className={styles.visuallyHidden}>, </span>
          {live ? `${seconds}s` : `for ${Math.max(seconds, 1)}s`}
        </span>
      )}
    </p>
  );
}
