import { adsRoute } from "@/lib/ads-request";
import { AdStoreError, adGraph } from "@/lib/ad-store";
import { searchLocations } from "@/lib/meta-ads";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const query = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 60);
  return adsRoute(req, async ({ db, user }) => {
    if (query.length < 2) return { locations: [] };
    const link = await adGraph(db, user.email);
    if (!link) throw new AdStoreError("Jagah search karne ke liye pehle ad account connect karein.", 409);
    return { locations: await searchLocations(link.graph, query) };
  });
}
