import { NextResponse } from "next/server";
import { crmRequestContext } from "@/lib/crm-request-context";
import { googleConfigured, googleConnection } from "@/lib/google-oauth";
import { socialConfigStatus } from "@/lib/social-accounts";
import { connectMetaAccounts, savedMetaTokens } from "@/lib/social-connect";
import { socialAllowed, socialRoute } from "@/lib/social-request";
import { storageReady } from "@/lib/social-uploads";

export const runtime = "nodejs";

export async function GET() {
  const c = await crmRequestContext();
  if (c.error) return c.error;
  try {
    const [socialSnap, userSnap] = await Promise.all([
      c.db!.collection("social_accounts").where("userId", "==", c.user!.email).get(),
      c.db!.collection("users").doc(c.user!.email).get(),
    ]);
    const accounts = socialSnap.docs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        platform: d.platform,
        accountId: d.accountId,
        accountName: d.accountName,
        username: d.username || null,
        status: d.status || "connected",
        updatedAt: d.updatedAt || null,
      };
    });
    const userData = userSnap.data() || {};
    const youtube = await googleConnection(c.db!, c.user!.email, "youtube");
    return NextResponse.json({
      config: socialConfigStatus(),
      whatsappConnected: Boolean(userData.whatsappConnected || userData.phoneNumberId),
      socialEnabled: socialAllowed(c.user!),
      storageReady: storageReady(),
      youtube: { available: googleConfigured(), ...youtube },
      canReuseToken: (await savedMetaTokens(c.db!, c.user!)).length > 0,
      accounts,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to load social accounts." }, { status: 503 });
  }
}

/** Links Facebook Pages and Instagram with the customer's own permanent token. */
export async function POST(req: Request) {
  return socialRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    return { pages: await connectMetaAccounts(db, user, String(input.token || "").trim()) };
  });
}

export async function DELETE(req: Request) {
  const c = await crmRequestContext();
  if (c.error) return c.error;
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "Account id required." }, { status: 400 });
  const ref = c.db!.collection("social_accounts").doc(id);
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.userId !== c.user!.email) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }
  await ref.delete();
  return NextResponse.json({ ok: true });
}
