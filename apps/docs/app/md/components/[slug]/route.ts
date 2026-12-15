import { COMPONENTS } from "@keystone-ui/ui/docs";
import { componentMarkdown } from "../../../_docs/markdown";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return COMPONENTS.map((c) => ({ slug: c.slug }));
}

/** Served at /components/<slug>.md, through a rewrite in next.config.ts. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const text = componentMarkdown((await params).slug);
  if (!text) return new Response("Not found", { status: 404 });
  return new Response(text, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
