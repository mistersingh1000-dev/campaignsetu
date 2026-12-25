import { adsRoute } from "@/lib/ads-request";
import { AdStoreError } from "@/lib/ad-store";
import { createGoogleAd, listGoogleAds } from "@/lib/google-ad-store";
import type { GoogleChannel } from "@/lib/google-ad-maker";
import { consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

function channelOf(value: unknown): GoogleChannel {
  if (value !== "search" && value !== "youtube") throw new AdStoreError("Google ya YouTube chunein.");
  return value;
}

export async function GET(req: Request) {
  return adsRoute(req, async ({ db, user }) => ({ ads: await listGoogleAds(db, user.email, channelOf(new URL(req.url).searchParams.get("channel"))) }));
}

export async function POST(req: Request) {
  return adsRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const channel = channelOf(input.channel);
    const limit = await consumeRateLimit(db, "ad-create", user.email, 60, 60 * 60 * 1000);
    if (!limit.allowed) throw new AdStoreError("Bahut saare ads ek saath ban gaye. Thodi der baad try karein.", 429);
    return { ad: await createGoogleAd(db, user.email, channel, input.copyOf ? String(input.copyOf) : undefined) };
  });
}
