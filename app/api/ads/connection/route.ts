import { adsRoute } from "@/lib/ads-request";
import { AdStoreError, getAdConnection, removeAdConnection, saveAdConnection } from "@/lib/ad-store";
import { cleanAccountId } from "@/lib/meta-ads";
import { decryptCredential } from "@/lib/credential-crypto";
import { isAccessToken, isNumericId } from "@/lib/manual-connect";
import type { AppUser } from "@/lib/db";

export const runtime = "nodejs";

/** The permanent token pasted in Channels also works for ads when it has the ads permissions. */
const channelToken = (user: AppUser) => (user.wa_connection_mode === "manual" ? decryptCredential(user.wa_token) : null);

export async function GET(req: Request) {
  const fresh = new URL(req.url).searchParams.get("fresh") === "1";
  return adsRoute(req, async ({ db, user }) => ({
    connection: await getAdConnection(db, user.email, fresh),
    canReuseToken: Boolean(channelToken(user)),
    hasAppSecret: Boolean(user.wa_app_secret),
    whatsappConnected: Boolean(user.phone_number_id && user.wa_registered !== false),
  }));
}

export async function POST(req: Request) {
  return adsRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const accountId = cleanAccountId(input.accountId);
    if (!isNumericId(accountId)) throw new AdStoreError("Ad account ID sirf numbers hota hai. Ads Manager me account ke naam ke saath likha milega.");
    const pasted = String(input.token || "").trim();
    const token = pasted || channelToken(user);
    if (!token || !isAccessToken(token)) throw new AdStoreError("Permanent token poora paste karein (EAA se shuru hota hai).");
    await saveAdConnection(db, user.email, accountId, token);
    return { connection: await getAdConnection(db, user.email) };
  });
}

export async function DELETE(req: Request) {
  return adsRoute(req, ({ db, user }) => removeAdConnection(db, user.email));
}
