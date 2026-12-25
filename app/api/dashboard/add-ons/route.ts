import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_NAME, verifySession } from "@/lib/auth";
import { findUser, getDb } from "@/lib/db";
import { getAlertSettings } from "@/lib/lead-alerts";
import { creditBalance, getAiChatSettings } from "@/lib/ai-chat";
import { listAiKeys } from "@/lib/ai-keys";
import { forwardLeadToWebhook, getLeadWebhook, saveLeadWebhook } from "@/lib/lead-webhooks";

export const runtime = "nodejs";

async function ctx() {
  const jar = await cookies();
  const session = await verifySession(jar.get(COOKIE_NAME)?.value);
  const db = getDb();
  return session && db ? { userId: session.sub, db } : null;
}

/** One status view of every connection and add-on of the workspace. */
async function summary(db: NonNullable<ReturnType<typeof getDb>>, userId: string) {
  const [user, pages, alerts, ai, keys, balance, hook] = await Promise.all([
    findUser(db, userId),
    db.collection("crm_facebook_pages").where("userId", "==", userId).get(),
    getAlertSettings(db, userId),
    getAiChatSettings(db, userId),
    listAiKeys(db, userId),
    creditBalance(db, userId),
    getLeadWebhook(db, userId),
  ]);
  const pageDocs = pages.docs.map((d) => d.data());
  return {
    whatsapp: Boolean(user?.phone_number_id && user?.wa_token),
    facebookPages: pageDocs.filter((p) => p.status === "subscribed").length,
    messaging: pageDocs.some((p) => p.messaging === "subscribed"),
    instagram: pageDocs.some((p) => p.instagramUsername),
    leadAlerts: alerts.enabled,
    aiChatbot: ai.enabled,
    aiSource: ai.source,
    aiKeys: keys,
    aiCredits: balance,
    webhook: { enabled: hook.enabled, url: hook.url, secret: hook.secret, lastStatus: hook.lastStatus, lastSentAt: hook.lastSentAt },
  };
}

export async function GET() {
  const c = await ctx();
  if (!c) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  return NextResponse.json(await summary(c.db, c.userId), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const c = await ctx();
  if (!c) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  if (origin && req.headers.get("origin") && req.headers.get("origin") !== new URL(origin).origin) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  try {
    if (body.action === "save_webhook") {
      await saveLeadWebhook(c.db, c.userId, { enabled: body.enabled === true, url: String(body.url || "") });
    } else if (body.action === "test_webhook") {
      const r = await forwardLeadToWebhook(c.db, c.userId, "test", { source: "Test lead", name: "Test Customer", phone: "919999999999", details: "This is a test from your dashboard" }, fetch, true);
      if (r !== "sent") return NextResponse.json({ ...(await summary(c.db, c.userId)), error: "Test lead nahi gaya. URL check karein." }, { status: 400 });
    } else {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
    return NextResponse.json(await summary(c.db, c.userId));
  } catch (e: any) {
    if (e?.message === "invalid_url") return NextResponse.json({ error: "Sirf https:// wala public webhook URL daalein (Zapier, Pabbly, Make…)." }, { status: 400 });
    return NextResponse.json({ error: "Save nahi ho paya." }, { status: 500 });
  }
}
