import { adsRoute } from "@/lib/ads-request";
import { AdStoreError, createAd, listAds } from "@/lib/ad-store";
import { consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(req: Request) {
  return adsRoute(req, async ({ db, user }) => ({ ads: await listAds(db, user.email) }));
}

export async function POST(req: Request) {
  return adsRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const limit = await consumeRateLimit(db, "ad-create", user.email, 60, 60 * 60 * 1000);
    if (!limit.allowed) throw new AdStoreError("Bahut saare ads ek saath ban gaye. Thodi der baad try karein.", 429);
    return { ad: await createAd(db, user.email, input.copyOf ? String(input.copyOf) : undefined) };
  });
}
