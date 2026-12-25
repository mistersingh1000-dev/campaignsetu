import type { Firestore } from "firebase-admin/firestore";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";

/**
 * Third-party add-ons: every new lead is POSTed as JSON to the customer's own
 * webhook URL (Zapier, Pabbly Connect, Make, n8n, Google Apps Script, any CRM).
 * The body is signed: X-Signature-256 = "sha256=" + HMAC-SHA256(secret, body).
 */

export type LeadWebhookSettings = { enabled: boolean; url: string; secret: string; lastStatus: string | null; lastSentAt: string | null };
export type LeadEvent = { source: string; name: string; phone?: string; details?: string };

const ref = (db: Firestore, userId: string) => db.collection("lead_webhooks").doc(userId);

/** https only, no credentials, no raw IPs or internal host names. */
export function safeWebhookUrl(value: unknown): string | null {
  try {
    const u = new URL(String(value || "").trim());
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
    if (isIP(host.replace(/^\[|\]$/g, "")) || !host.includes(".") || /(^|\.)(localhost|local|internal|lan|home)$/.test(host)) return null;
    return u.toString().slice(0, 1000);
  } catch {
    return null;
  }
}

export async function getLeadWebhook(db: Firestore, userId: string): Promise<LeadWebhookSettings> {
  const d = (await ref(db, userId).get()).data() || {};
  return { enabled: d.enabled === true, url: String(d.url || ""), secret: String(d.secret || ""), lastStatus: d.lastStatus || null, lastSentAt: d.lastSentAt || null };
}

export async function saveLeadWebhook(db: Firestore, userId: string, input: { enabled: boolean; url: string }) {
  const current = await getLeadWebhook(db, userId);
  const url = input.url ? safeWebhookUrl(input.url) : "";
  if (input.url && !url) throw Error("invalid_url");
  await ref(db, userId).set({ enabled: input.enabled && Boolean(url), url, secret: current.secret || "whsec_" + randomBytes(16).toString("hex"), updatedAt: new Date().toISOString() }, { merge: true });
  return getLeadWebhook(db, userId);
}

/** Sends one lead. Never throws; duplicates (webhook retries) are skipped by eventId. */
export async function forwardLeadToWebhook(db: Firestore, userId: string, eventId: string, lead: LeadEvent, request: typeof fetch = fetch, test = false): Promise<"sent" | "off" | "duplicate" | "failed"> {
  try {
    const s = await getLeadWebhook(db, userId);
    if (!s.url || (!s.enabled && !test)) return "off";
    if (!test) {
      try {
        await db.collection("lead_webhook_events").doc(createHash("sha256").update(`${userId}:${eventId}`).digest("hex")).create({ userId, at: new Date().toISOString() });
      } catch {
        return "duplicate";
      }
    }
    const body = JSON.stringify({ event: test ? "test" : "lead.created", source: lead.source, name: lead.name, phone: lead.phone || "", details: lead.details || "", receivedAt: new Date().toISOString() });
    const res = await request(s.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Signature-256": "sha256=" + createHmac("sha256", s.secret).update(body).digest("hex") },
      body,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    const status = res.ok ? "sent" : "failed";
    await ref(db, userId).set({ lastStatus: res.ok ? `OK ${res.status}` : `Error ${res.status}`, lastSentAt: new Date().toISOString() }, { merge: true });
    return status;
  } catch {
    await ref(db, userId).set({ lastStatus: "Error: no response", lastSentAt: new Date().toISOString() }, { merge: true }).catch(() => {});
    return "failed";
  }
}
