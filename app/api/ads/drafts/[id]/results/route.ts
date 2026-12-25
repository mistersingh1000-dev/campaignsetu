import { adsRoute } from "@/lib/ads-request";
import { publishedAd } from "@/lib/ad-store";
import { readAdResults } from "@/lib/meta-ads";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return adsRoute(req, async ({ db, user }) => {
    const { ad, meta, graph } = await publishedAd(db, user.email, id);
    return { results: await readAdResults(graph, ad.input.goal, meta) };
  });
}
