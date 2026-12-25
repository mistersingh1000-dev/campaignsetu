import { adsRoute } from "@/lib/ads-request";
import { chooseGoogleAccount, disconnectGoogleAds, getGoogleConnection } from "@/lib/google-ad-store";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  const fresh = new URL(req.url).searchParams.get("fresh") === "1";
  return adsRoute(req, async ({ db, user }) => ({ connection: await getGoogleConnection(db, user.email, fresh) }));
}

/** Chooses which Google Ads account new ads go into. */
export async function POST(req: Request) {
  return adsRoute(req, async ({ db, user }) => {
    const { accountId } = await req.json().catch(() => ({}));
    return { connection: await chooseGoogleAccount(db, user.email, String(accountId || "")) };
  });
}

export async function DELETE(req: Request) {
  return adsRoute(req, ({ db, user }) => disconnectGoogleAds(db, user.email));
}
