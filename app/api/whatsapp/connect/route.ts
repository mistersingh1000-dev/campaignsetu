import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_NAME, verifySession } from "@/lib/auth";
import { getDb, findUser, updateUser } from "@/lib/db";
import { decryptCredential, encryptCredential } from "@/lib/credential-crypto";
import { accessState, paidFeatureError } from "@/lib/entitlements";
import { hashVerifyToken, isAccessToken, isAppSecret, isNumericId, newVerifyToken, webhookUrl } from "@/lib/manual-connect";

export const runtime = "nodejs";

async function graph(path: string, token: string, init: RequestInit = {}) {
  const version = process.env.WHATSAPP_API_VERSION || "v26.0";
  const r = await fetch(`https://graph.facebook.com/${version}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
    cache: "no-store",
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, data };
}

async function session() {
  const jar = await cookies();
  return verifySession(jar.get(COOKIE_NAME)?.value);
}

/** Webhook details the customer pastes into their own Meta app. */
export async function GET() {
  const s = await session();
  if (!s) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  const db = getDb();
  if (!db) return NextResponse.json({ error: "database_not_configured" }, { status: 503 });
  const user = await findUser(db, s.sub);
  if (!user) return NextResponse.json({ error: "user_not_found" }, { status: 404 });
  let token = decryptCredential(user.wa_verify_token || null);
  if (!token) {
    token = newVerifyToken();
    await updateUser(db, s.sub, { wa_verify_token: encryptCredential(token), wa_verify_hash: hashVerifyToken(token) });
  }
  return NextResponse.json(
    {
      callbackUrl: webhookUrl("/api/webhooks/whatsapp"),
      verifyToken: token,
      connected: Boolean(user.phone_number_id && user.wa_token),
      phoneNumberId: user.phone_number_id,
      wabaId: user.waba_id,
      mode: user.wa_connection_mode || null,
      webhookVerifiedAt: user.wa_webhook_verified_at || null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/** Manual connection with the customer's own Meta app credentials. */
export async function POST(req: Request) {
  const s = await session();
  if (!s) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  const db = getDb();
  if (!db) return NextResponse.json({ error: "database_not_configured", message: "The database is not configured on the server." }, { status: 503 });
  const user = await findUser(db, s.sub);
  if (!user) return NextResponse.json({ error: "user_not_found" }, { status: 404 });
  const access = accessState(user);
  if (!access.active) {
    const denied = paidFeatureError(access);
    return NextResponse.json({ error: denied.error, message: denied.message }, { status: denied.status });
  }

  const input = await req.json().catch(() => ({}));
  const phoneNumberId = String(input.phone_number_id || "").trim();
  const wabaId = String(input.waba_id || "").trim();
  const token = String(input.wa_token || "").trim();
  const appSecret = String(input.app_secret || "").trim();
  const pin = String(input.pin || "").trim();

  if (!isNumericId(phoneNumberId)) return NextResponse.json({ error: "missing", message: "Phone Number ID sahi nahi hai. Ye sirf numbers hota hai (WhatsApp → API Setup page se copy karein)." }, { status: 400 });
  if (!isNumericId(wabaId)) return NextResponse.json({ error: "missing", message: "WhatsApp Business Account ID sahi nahi hai. Ye sirf numbers hota hai." }, { status: 400 });
  if (!isAccessToken(token)) return NextResponse.json({ error: "missing", message: "Permanent access token sahi nahi lag raha. System User se generate kiya poora token paste karein." }, { status: 400 });
  if (!isAppSecret(appSecret)) return NextResponse.json({ error: "missing", message: "App Secret 32 characters ka hota hai (App settings → Basic → App secret → Show)." }, { status: 400 });
  if (pin && !/^\d{6}$/.test(pin)) return NextResponse.json({ error: "missing", message: "PIN 6 digits ka hona chahiye." }, { status: 400 });

  try {
    const phone = await graph(`${encodeURIComponent(phoneNumberId)}?fields=id,display_phone_number,verified_name`, token);
    if (!phone.ok || String(phone.data?.id || "") !== phoneNumberId) {
      return NextResponse.json({ error: "invalid", message: phone.data?.error?.message || "Meta ne token ya Phone Number ID reject kar diya. Dono dobara check karein." }, { status: 400 });
    }
    const numbers = await graph(`${encodeURIComponent(wabaId)}/phone_numbers?fields=id&limit=100`, token);
    if (!numbers.ok || !(numbers.data?.data || []).some((n: any) => String(n?.id) === phoneNumberId)) {
      return NextResponse.json({ error: "waba_mismatch", message: numbers.data?.error?.message || "Ye phone number is WhatsApp Business Account me nahi mila. WABA ID check karein." }, { status: 400 });
    }

    // Another workspace must not take over a number that is already connected.
    const owners = await db.collection("users").where("phone_number_id", "==", phoneNumberId).limit(2).get();
    if (owners.docs.some((d) => d.id !== user.id)) {
      return NextResponse.json({ error: "number_in_use", message: "Ye number kisi aur account se pehle se connected hai. Support se baat karein." }, { status: 409 });
    }

    const warnings: string[] = [];
    if (pin) {
      const reg = await graph(`${encodeURIComponent(phoneNumberId)}/register`, token, { method: "POST", body: JSON.stringify({ messaging_product: "whatsapp", pin }) });
      if (!reg.ok) warnings.push("Number registration: " + (reg.data?.error?.message || "failed"));
    }
    // Subscribe the customer's own app to their WABA so message webhooks are sent.
    const sub = await graph(`${encodeURIComponent(wabaId)}/subscribed_apps`, token, { method: "POST" });
    if (!sub.ok || sub.data?.success !== true) warnings.push("Webhook subscription: " + (sub.data?.error?.message || "failed"));

    let verifyToken = decryptCredential(user.wa_verify_token || null);
    const tokenUpdates: Record<string, string> = {};
    if (!verifyToken) {
      verifyToken = newVerifyToken();
      tokenUpdates.wa_verify_token = encryptCredential(verifyToken);
      tokenUpdates.wa_verify_hash = hashVerifyToken(verifyToken);
    }

    await updateUser(db, s.sub, {
      phone_number_id: phoneNumberId,
      waba_id: wabaId,
      wa_token: encryptCredential(token),
      wa_app_secret: encryptCredential(appSecret),
      wa_connection_mode: "manual",
      wa_registered: true,
      wa_registration_error: warnings.join(" | ") || null,
      wa_connected_at: new Date().toISOString(),
      ...tokenUpdates,
    });

    return NextResponse.json({
      ok: true,
      phone_number_id: phoneNumberId,
      display: phone.data?.display_phone_number || "",
      verifiedName: phone.data?.verified_name || "",
      callbackUrl: webhookUrl("/api/webhooks/whatsapp"),
      verifyToken,
      warnings,
    });
  } catch {
    return NextResponse.json({ error: "verify_failed", message: "Meta se connect nahi ho paya. Thodi der baad try karein." }, { status: 502 });
  }
}
