import { toDTCG } from "@keystone-ui/tokens/dtcg";

export const dynamic = "force-static";

/** The same tokens.json the published package ships, at a URL an agent can fetch. */
export function GET() {
  return Response.json(toDTCG());
}
