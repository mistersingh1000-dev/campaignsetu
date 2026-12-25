import type { Firestore } from "firebase-admin/firestore";
import { createHash } from "node:crypto";
import type { AppUser } from "./db";
import { whatsappApiToken } from "./whatsapp-auth";
import { forwardLeadToWebhook } from "./lead-webhooks";

/**
 * Sends every new enquiry to the business owner's own WhatsApp.
 *
 * The message goes out from the workspace's connected WhatsApp API number. Meta
 * only allows an approved template outside the 24-hour window, so the template
 * is tried first and plain text is the fallback.
 */

export const ALERT_TEMPLATE = "crm_new_enquiry_alert";
const LANGUAGE = "en_US";
const BODY = "New enquiry received.\nName: {{1}}\nPhone: {{2}}\nDetails: {{3}}\nPlease open your CRM to follow up.";

export type LeadAlert = { source: string; name: string; phone?: string; details?: string };
export type AlertSettings = { enabled: boolean; phone: string; template: string; lastSentAt: string | null; lastError: string | null };

const url = (path: string) => `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v26.0"}/${path}`;
const doc = (db: Firestore, userId: string) => db.collection("lead_alerts").doc(userId);
export const alertPhone = (value: unknown) => {
  const digits = String(value || "").replace(/\D/g, "").replace(/^0+/, "");
  return digits.length === 10 ? `91${digits}` : digits;
};
// Template values may not contain new lines, tabs or long runs of spaces.
const oneLine = (value: string | undefined, max: number) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max) || "-";

async function call(path: string, token: string, body?: unknown, request: typeof fetch = fetch) {
  const response = await request(url(path), {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, data, error: String(data?.error?.error_user_msg || data?.error?.message || "") };
}

export async function getAlertSettings(db: Firestore, userId: string): Promise<AlertSettings> {
  const data = (await doc(db, userId).get()).data() || {};
  return { enabled: data.enabled === true, phone: data.phone || "", template: data.template || "", lastSentAt: data.lastSentAt || null, lastError: data.lastError || null };
}

const ready = (user: AppUser) => Boolean(user.phone_number_id && user.waba_id && user.wa_registered !== false);

/** Reads the template's approval state from Meta, creating the template the first time. */
export async function ensureAlertTemplate(user: AppUser, request: typeof fetch = fetch): Promise<{ status: string; error: string }> {
  const token = whatsappApiToken(user);
  if (!ready(user) || !token) return { status: "", error: "WhatsApp API connected nahi hai." };
  const found = await call(`${user.waba_id}/message_templates?name=${ALERT_TEMPLATE}&fields=name,status,language`, token, undefined, request);
  const existing = (found.data?.data || []).find((t: any) => t.name === ALERT_TEMPLATE && t.language === LANGUAGE);
  if (existing) return { status: String(existing.status || ""), error: "" };
  if (!found.ok) return { status: "", error: found.error };
  const made = await call(`${user.waba_id}/message_templates`, token, {
    name: ALERT_TEMPLATE, language: LANGUAGE, category: "UTILITY",
    components: [{ type: "BODY", text: BODY, example: { body_text: [["Asha Sharma", "+919800000000", "Facebook lead form, Ludhiana"]] } }],
  }, request);
  return made.ok ? { status: String(made.data?.status || "PENDING"), error: "" } : { status: "", error: made.error || "Template nahi bana." };
}

export async function saveAlertSettings(db: Firestore, user: AppUser, input: { enabled?: unknown; phone?: unknown }, request: typeof fetch = fetch): Promise<AlertSettings> {
  if (input.enabled !== true) {
    await doc(db, user.email).set({ userId: user.email, enabled: false }, { merge: true });
    return getAlertSettings(db, user.email);
  }
  const phone = alertPhone(input.phone);
  if (!/^\d{11,15}$/.test(phone)) throw new Error("WhatsApp number sahi nahi hai. 10 digit number likhein.");
  const token = whatsappApiToken(user);
  if (!ready(user) || !token) throw new Error("Pehle Channels me WhatsApp API connect karein. Alert usi number se jaata hai.");
  const own = await call(`${user.phone_number_id}?fields=display_phone_number`, token, undefined, request);
  if (own.ok && alertPhone(own.data?.display_phone_number) === phone) throw new Error("Ye aapka API wala number hai. Alert ke liye apna dusra (personal) WhatsApp number likhein.");
  const template = await ensureAlertTemplate(user, request);
  if (!template.status) throw new Error(`Meta par alert template nahi bana. ${template.error}`.trim());
  await doc(db, user.email).set({ userId: user.email, enabled: true, phone, template: template.status, lastError: null }, { merge: true });
  return getAlertSettings(db, user.email);
}

/**
 * Never throws: an alert problem must not make Meta resend the webhook or lose
 * the lead. eventId makes a retried webhook send only one alert.
 */
export async function sendLeadAlert(db: Firestore, userId: string, eventId: string, alert: LeadAlert, request: typeof fetch = fetch): Promise<"sent" | "off" | "duplicate" | "failed"> {
  // Third-party add-ons (Zapier, Pabbly, Make, Sheets…) get every new lead too.
  await forwardLeadToWebhook(db, userId, eventId, alert, request);
  try {
    const settings = await getAlertSettings(db, userId);
    if (!settings.enabled || !settings.phone) return "off";
    if (alertPhone(alert.phone) === settings.phone) return "off"; // The owner testing their own number.
    const user = (await db.collection("users").doc(userId).get()).data() as AppUser | undefined;
    const token = user ? whatsappApiToken(user) : null;
    if (!user || !token || !ready(user)) return "off";
    try {
      await db.collection("lead_alert_events").doc(createHash("sha256").update(`${userId}:${eventId}`).digest("hex")).create({ userId, at: new Date().toISOString() });
    } catch {
      return "duplicate";
    }
    const values = [oneLine(alert.name, 100), oneLine(alert.phone, 30), oneLine([alert.source, alert.details].filter(Boolean).join(": "), 400)];
    const to = { messaging_product: "whatsapp", to: settings.phone };
    const path = `${user.phone_number_id}/messages`;
    let result = await call(path, token, {
      ...to, type: "template",
      template: { name: ALERT_TEMPLATE, language: { code: LANGUAGE }, components: [{ type: "body", parameters: values.map((text) => ({ type: "text", text })) }] },
    }, request);
    if (!result.ok) {
      const text = BODY.replace(/\{\{(\d)\}\}/g, (_, n) => values[Number(n) - 1]);
      result = await call(path, token, { ...to, type: "text", text: { preview_url: false, body: text } }, request);
    }
    await doc(db, userId).set(result.ok ? { lastSentAt: new Date().toISOString(), lastError: null } : { lastError: (result.error || "Meta ne alert nahi bheja.").slice(0, 300) }, { merge: true });
    return result.ok ? "sent" : "failed";
  } catch (error: any) {
    console.error("Lead alert failed", error?.message || error);
    return "failed";
  }
}
