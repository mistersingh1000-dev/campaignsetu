import { adsRoute } from "@/lib/ads-request";
import { AdStoreError } from "@/lib/ad-store";
import { createListing, listListings } from "@/lib/listing-store";
import { consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(req: Request) {
  return adsRoute(req, async ({ db, user }) => ({ listings: await listListings(db, user.email) }));
}

export async function POST(req: Request) {
  return adsRoute(req, async ({ db, user }) => {
    const limit = await consumeRateLimit(db, "listing-create", user.email, 30, 60 * 60 * 1000);
    if (!limit.allowed) throw new AdStoreError("Bahut saari listing ek saath ban gayi. Thodi der baad try karein.", 429);
    return { listing: await createListing(db, user.email) };
  });
}
