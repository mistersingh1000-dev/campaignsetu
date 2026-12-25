import { adsRoute } from "@/lib/ads-request";
import { AdStoreError } from "@/lib/ad-store";
import { publishGoogleAd } from "@/lib/google-ad-store";
import { consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Builds the ad in Google Ads in a paused state. Starting it is a separate request. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return adsRoute(req, async ({ db, user }) => {
    const limit = await consumeRateLimit(db, "ad-publish", user.email, 20, 60 * 60 * 1000);
    if (!limit.allowed) throw new AdStoreError("Ek ghante me bahut koshish ho gayi. Thodi der baad try karein.", 429);
    return { ad: await publishGoogleAd(db, user.email, id) };
  });
}
