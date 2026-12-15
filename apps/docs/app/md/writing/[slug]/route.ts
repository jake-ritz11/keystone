import { WRITING } from "../../../_docs/registry";
import { writingMarkdown } from "../../../_docs/markdown";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return WRITING.map((w) => ({ slug: w.slug }));
}

/** Served at /writing/<slug>.md, through a rewrite in next.config.ts. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const text = writingMarkdown((await params).slug);
  if (!text) return new Response("Not found", { status: 404 });
  return new Response(text, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
