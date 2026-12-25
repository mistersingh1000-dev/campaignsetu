import { adsRoute } from "@/lib/ads-request";
import { googleApi } from "@/lib/google-ad-store";
import { searchGoogleLocations } from "@/lib/google-ads";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const query = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 60);
  return adsRoute(req, async ({ db, user }) => ({ locations: query.length < 2 ? [] : await searchGoogleLocations(await googleApi(db, user.email), query) }));
}
