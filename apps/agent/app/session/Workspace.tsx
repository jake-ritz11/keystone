"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { diffHunks, paths, type Workspace } from "@keystone-ui/agent-core";
import { Badge, DiffView, SegmentedControl, Select, Tab, TabList, TabPanel, Tabs } from "@keystone-ui/ui";
import type { Citation } from "./cite";
import styles from "./session.module.css";

/**
 * The preview's chosen scheme, applied to the page's own media queries: always-true for the
 * chosen one, always-false for the other. Browsers differ on whether an iframe's color-scheme
 * reaches the page inside it, so this doesn't rely on it.
 */
function withScheme(html: string, scheme: "light" | "dark"): string {
  return html.replace(/\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)/g, (_, wanted: string) =>
    wanted === scheme ? "(min-width: 0px)" : "(max-width: 0px)",
  );
}

/**
 * The workspace path a link on `from` points to, or undefined for one that leaves the workspace.
 * Resolved the way a browser would, against a made-up origin that stands for the workspace.
 */
export function linkTarget(href: string, from: string): string | undefined {
  const root = "https://workspace.invalid/";
  const url = new URL(href, root + from);
  if (url.origin !== new URL(root).origin) return undefined;
  const path = decodeURIComponent(url.pathname.slice(1));
  return path === "" || path.endsWith("/") ? `${path}index.html` : path;
}

/**
 * Where a rewritten page link sends the frame. Loading it tells the app which page was asked for,
 * through the frame's load event, which fires in the app rather than in the frame.
 */
const FOLLOW = "about:blank#workspace=";

/**
 * Renders a page from the in-memory workspace: its linked stylesheets inlined, and its links to
 * other workspace pages pointed at FOLLOW, since a relative link in a srcdoc frame would load the
 * app's own URL. Same-page anchors and links that leave the workspace are left alone.
 */
function pageDocument(workspace: Workspace, page: string, scheme: "light" | "dark"): string {
  const html = workspace[page] ?? "<p>This page doesn't exist.</p>";
  const inlined = html.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/g, (tag, href: string) => {
    const css = workspace[href.replace(/^\.?\//, "")];
    return css === undefined ? tag : `<style>\n${css}\n</style>`;
  });
  const linked = inlined.replace(/(<a\b[^>]*?\bhref=)(["'])(.*?)\2/gi, (tag, start: string, quote: string, href: string) => {
    const target = href.startsWith("#") ? undefined : linkTarget(href, page);
    return target === undefined ? tag : `${start}${quote}${FOLLOW}${encodeURIComponent(target)}${quote}`;
  });
  // The workspace holds text files only, so a relative image would ask the app's own server for
  // it and show a broken image. It gets a labelled placeholder instead; its alt text, or the lack
  // of it, is left as the agent wrote it.
  const imaged = linked.replace(/(<img\b[^>]*?\bsrc=)(["'])(.*?)\2/gi, (tag, start: string, quote: string, src: string) =>
    /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(src) ? tag : `${start}${quote}${placeholder(src)}${quote}`,
  );
  return withScheme(imaged, scheme);
}

/** A grey box the size of a screenshot, named after the file it stands for. */
function placeholder(name: string): string {
  const label = name.replace(/[<>&"']/g, "");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">` +
    `<rect width="640" height="360" fill="currentColor" fill-opacity="0.08"/>` +
    `<text x="320" y="185" text-anchor="middle" font-family="sans-serif" font-size="20" fill="currentColor" fill-opacity="0.55">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

interface Frame {
  id: number;
  doc: string;
  ready: boolean;
}

/**
 * The preview, double-buffered. A new document loads in a second frame behind the current one
 * and fades in once it has rendered, so an edit (or Now / Before) dissolves into place instead
 * of blinking through an empty frame. Only the newest frame is named and reachable.
 */
function PreviewFrame({ doc, title, scheme, onFollow }: { doc: string; title: string; scheme: "light" | "dark"; onFollow: (page: string) => void }) {
  const nextId = useRef(1);

  // A followed page link loads FOLLOW in the frame; read which page it asked for.
  const followed = (frame: HTMLIFrameElement) => {
    let href = "";
    try {
      href = frame.contentWindow?.location.href ?? "";
    } catch {
      return; // A link that left the workspace: a page on another origin can't be read.
    }
    if (href.startsWith(FOLLOW)) onFollow(decodeURIComponent(href.slice(FOLLOW.length)));
  };
  const [frames, setFrames] = useState<Frame[]>([{ id: 0, doc, ready: true }]);

  useEffect(() => {
    setFrames((current) => (current.at(-1)?.doc === doc ? current : [...current.slice(-1), { id: nextId.current++, doc, ready: false }]));
  }, [doc]);

  const newest = frames.at(-1)!;
  const markReady = (id: number) => setFrames((all) => all.map((f) => (f.id === id && !f.ready ? { ...f, ready: true } : f)));

  // If a load event never comes, show the frame anyway rather than leave the old page up.
  useEffect(() => {
    if (newest.ready) return;
    const timer = setTimeout(() => markReady(newest.id), 1000);
    return () => clearTimeout(timer);
  }, [newest.id, newest.ready]);

  // Once the newest frame has faded in, drop the ones under it: when its fade ends, or after a
  // while regardless (reduced motion has no fade, so no transitionend).
  const dropOlder = () => setFrames((current) => (current.length > 1 ? current.slice(-1) : current));
  useEffect(() => {
    if (!newest.ready || frames.length === 1) return;
    const timer = setTimeout(dropOlder, 1000);
    return () => clearTimeout(timer);
  }, [newest.ready, frames.length]);

  return frames.map((frame) => {
    const current = frame.id === newest.id;
    return (
      // No scripts and no forms, so the agent's HTML can render but can't do anything.
      // Same-origin lets the app read which page a followed link asked for; without scripts the
      // page itself gains nothing from it. The frame's color-scheme becomes the page's, so a site's dark
      // mode can be previewed without changing the app's theme.
      <iframe
        key={frame.id}
        className={styles.frame}
        title={current ? title : undefined}
        aria-hidden={current ? undefined : true}
        tabIndex={current ? undefined : -1}
        sandbox="allow-same-origin"
        srcDoc={frame.doc}
        style={{ colorScheme: scheme }}
        data-ready={frame.ready || undefined}
        onLoad={(event) => {
          followed(event.currentTarget);
          markReady(frame.id);
        }}
        onTransitionEnd={current ? dropOlder : undefined}
      />
    );
  });
}

/** A workspace's pages, rendered. With a baseline, Now and Before compare the two. */
export function Preview({ workspace, baseline }: { workspace: Workspace; baseline?: Workspace }) {
  const pages = paths(workspace).filter((p) => p.endsWith(".html"));
  // Open on the home page; the list itself is alphabetical.
  const [page, setPage] = useState(pages.includes("index.html") ? "index.html" : (pages[0] ?? "index.html"));
  const [side, setSide] = useState<"after" | "before">("after");
  const [width, setWidth] = useState<"desktop" | "phone">("desktop");
  const [scheme, setScheme] = useState<"light" | "dark">("light");
  const source = side === "before" && baseline ? baseline : workspace;
  const doc = useMemo(() => pageDocument(source, page, scheme), [source, page, scheme]);
  // A followed link can lead to a page that doesn't exist; it stays listed while it's shown.
  const listed = pages.includes(page) ? pages : [...pages, page];

  return (
    <div className={styles.preview}>
      <div className={styles.previewBar}>
        <Select label="Page" hideLabel size="sm" value={page} onChange={(e) => setPage(e.target.value)} reserveMessageSpace={false}>
          {listed.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>
        {baseline && (
          <SegmentedControl
            aria-label="Version"
            size="sm"
            value={side}
            onValueChange={setSide}
            options={[
              { value: "after", label: "Now" },
              { value: "before", label: "Before" },
            ]}
          />
        )}
        <SegmentedControl
          aria-label="Color scheme"
          size="sm"
          value={scheme}
          onValueChange={setScheme}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
        <SegmentedControl
          aria-label="Width"
          size="sm"
          value={width}
          onValueChange={setWidth}
          options={[
            { value: "desktop", label: "Desktop" },
            { value: "phone", label: "Phone" },
          ]}
        />
      </div>
      <div className={styles.frameWrap} data-width={width}>
        <PreviewFrame doc={doc} title={`Preview of ${page}`} scheme={scheme} onFollow={setPage} />
      </div>
    </div>
  );
}

/**
 * A file's text, line by line, with the cited lines marked. Following a citation moves focus
 * here and scrolls the first cited line into view, so the place is where the reader's eyes are.
 */
function FileView({ path, text, cited, citation }: { path: string; text: string | undefined; cited?: Citation; citation?: number }) {
  const ref = useRef<HTMLPreElement>(null);
  const first = cited?.line;
  const last = cited?.end ?? first;

  useEffect(() => {
    const pre = ref.current;
    if (!pre || citation === undefined) return;
    pre.focus({ preventScroll: true });
    const line = first ? pre.querySelector<HTMLElement>(`[data-line="${first}"]`) : null;
    // Measured against the view itself: offsetTop counts from the nearest positioned ancestor,
    // which isn't the view, and overshot.
    if (line) pre.scrollTop += line.getBoundingClientRect().top - pre.getBoundingClientRect().top - pre.clientHeight / 3;
    else pre.scrollTop = 0;
    // Once per citation followed.
  }, [citation, path, first]);

  if (text === undefined) {
    return (
      <pre ref={ref} className={styles.fileView} tabIndex={0} aria-label={`Contents of ${path}`}>
        This file was deleted.
      </pre>
    );
  }
  const where = first ? (last !== first ? `, lines ${first} to ${last} marked` : `, line ${first} marked`) : "";
  return (
    <pre ref={ref} className={styles.fileView} tabIndex={0} aria-label={`Contents of ${path}${where}`}>
      {text.split("\n").map((content, i) => {
        const n = i + 1;
        const marked = first !== undefined && last !== undefined && n >= first && n <= last;
        return (
          <span key={i} className={styles.fileLine} data-line={n} data-cited={marked || undefined}>
            {content}
          </span>
        );
      })}
    </pre>
  );
}

/**
 * The site the agent is editing: a live preview, the changes so far, and the raw files.
 * `citation` is the last file reference the user followed from the conversation; each new one
 * (a new `seq`) switches to Files and shows that place.
 */
export function WorkspacePane({
  workspace,
  baseline,
  citation,
}: {
  workspace: Workspace;
  baseline: Workspace;
  citation?: { cite: Citation; seq: number };
}) {
  const changed = useMemo(
    () => [...new Set([...paths(workspace), ...paths(baseline)])].filter((p) => workspace[p] !== baseline[p]),
    [workspace, baseline],
  );
  const [tab, setTab] = useState("preview");
  const [file, setFile] = useState("index.html");
  const [cited, setCited] = useState<Citation | undefined>();

  useEffect(() => {
    if (!citation) return;
    setTab("files");
    setFile(citation.cite.path);
    setCited(citation.cite);
  }, [citation]);

  return (
    <Tabs value={tab} onValueChange={setTab} className={styles.workspace}>
      <TabList aria-label="Workspace">
        <Tab value="preview">Preview</Tab>
        <Tab value="changes">
          Changes{" "}
          {changed.length > 0 && (
            // Keyed on the count, so each new change remounts it and it bumps once.
            <Badge key={changed.length} tone="accent" className={styles.bump}>
              {changed.length}
            </Badge>
          )}
        </Tab>
        <Tab value="files">Files</Tab>
      </TabList>
      <TabPanel value="preview" className={styles.workspacePanel}>
        <Preview workspace={workspace} baseline={baseline} />
      </TabPanel>
      <TabPanel value="changes" className={styles.workspacePanel}>
        {changed.length === 0 ? (
          <p className={styles.panelText}>No changes yet.</p>
        ) : (
          <div className={styles.changes}>
            {changed.map((p) => (
              <DiffView key={p} path={p} hunks={diffHunks(baseline[p] ?? null, workspace[p] ?? null)} />
            ))}
          </div>
        )}
      </TabPanel>
      <TabPanel value="files" className={styles.workspacePanel}>
        <div className={styles.files}>
          <Select
            label="File"
            hideLabel
            size="sm"
            value={file}
            onChange={(e) => {
              setFile(e.target.value);
              setCited(undefined);
            }}
            reserveMessageSpace={false}
          >
            {paths(workspace).map((p) => (
              <option key={p} value={p}>
                {p}
                {workspace[p] !== baseline[p] ? " (changed)" : ""}
              </option>
            ))}
          </Select>
          <FileView path={file} text={workspace[file]} cited={cited?.path === file ? cited : undefined} citation={citation?.seq} />
        </div>
      </TabPanel>
    </Tabs>
  );
}
