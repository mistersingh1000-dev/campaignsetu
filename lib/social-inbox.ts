import type { Firestore } from "firebase-admin/firestore";
import { createHash } from "node:crypto";
import { saveLead, type Lead } from "@/lib/crm-db";
import { decryptCredential } from "@/lib/credential-crypto";
import { listEnabledAutomationRules, markAutomationRun } from "@/lib/automation-db";
import { matchAutomationRule } from "@/lib/automation-engine";
import { accessState } from "@/lib/entitlements";
import { assessLeadForm } from "@/lib/lead-qualification";
import { sendLeadAlert } from "@/lib/lead-alerts";
import { aiChatbotReply, reserveAiReply } from "@/lib/ai-chat";

/**
 * Facebook Messenger and Instagram Direct messages into the CRM.
 *
 * Meta delivers both to the Page webhook (`object: "page"` for Messenger,
 * `object: "instagram"` for Instagram, keyed by the Instagram professional
 * account linked to the connected Page). Each sender becomes one CRM lead,
 * every message is added to the lead's activity, and the workspace's keyword
 * chatbot rules reply automatically inside Meta's 24-hour response window.
 */

export type SocialChannel = "messenger" | "instagram";
export type SocialMessage = {
  channel: SocialChannel;
  accountId: string; // Page id (Messenger) or Instagram professional account id
  senderId: string;
  mid: string;
  text: string;
  timestamp: number;
};

const REPLY_COOLDOWN_MS = 10 * 60 * 1000;
const RESPONSE_WINDOW_MS = 23 * 60 * 60 * 1000;
const hash = (v: string) => createHash("sha256").update(v).digest("hex");

export function isOptOut(text: string): boolean {
  const t = text.trim().toUpperCase().replace(/[.!]+$/g, "");
  return ["STOP", "UNSUBSCRIBE", "REMOVE ME", "OPT OUT", "OPTOUT"].includes(t);
}

/** Extracts customer-sent messages from a Messenger or Instagram webhook body. */
export function parseSocialMessages(body: any): SocialMessage[] {
  const channel: SocialChannel | null =
    body?.object === "page" ? "messenger" : body?.object === "instagram" ? "instagram" : null;
  if (!channel) return [];
  const out: SocialMessage[] = [];
  for (const entry of body?.entry || []) {
    const accountId = String(entry?.id || "");
    if (!/^\d+$/.test(accountId)) continue;
    for (const ev of entry?.messaging || []) {
      const senderId = String(ev?.sender?.id || "");
      if (!/^\d+$/.test(senderId) || senderId === accountId) continue;
      const msg = ev?.message;
      const postback = ev?.postback;
      if (msg?.is_echo || msg?.is_deleted || msg?.is_unsupported) continue;
      const mid = String(msg?.mid || postback?.mid || "");
      if (!mid) continue;
      const text = String(
        msg?.quick_reply?.payload && msg?.text ? msg.text :
        msg?.text || postback?.title || postback?.payload ||
        (Array.isArray(msg?.attachments) && msg.attachments.length ? `[${msg.attachments[0]?.type || "attachment"}]` : "")
      ).slice(0, 2000);
      if (!text) continue;
      out.push({ channel, accountId, senderId, mid, text, timestamp: Number(ev?.timestamp || Date.now()) });
    }
  }
  return out;
}

type PageOwner = { userId: string; pageId: string; token: string };

async function resolveOwner(db: Firestore, m: SocialMessage): Promise<PageOwner | null> {
  let pageId = m.accountId;
  if (m.channel === "instagram") {
    const ig = await db.collection("crm_instagram_accounts").doc(m.accountId).get();
    if (!ig.exists) return null;
    pageId = String(ig.data()?.pageId || "");
  }
  const page = await db.collection("crm_facebook_pages").doc(pageId).get();
  const data = page.data();
  if (!page.exists || !data?.userId || !data?.token) return null;
  const token = decryptCredential(data.token);
  if (!token) return null;
  return { userId: String(data.userId), pageId, token };
}

async function senderName(m: SocialMessage, token: string, request: typeof fetch): Promise<string> {
  const fallback = (m.channel === "instagram" ? "Instagram user " : "Messenger user ") + m.senderId.slice(-4);
  try {
    const version = process.env.WHATSAPP_API_VERSION || "v26.0";
    const fields = m.channel === "instagram" ? "name,username" : "name";
    const r = await request(`https://graph.facebook.com/${version}/${m.senderId}?fields=${fields}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const d = await r.json().catch(() => ({}));
    const name = String(d?.name || (d?.username ? "@" + d.username : "")).trim().slice(0, 120);
    return r.ok && name ? name : fallback;
  } catch {
    return fallback;
  }
}

async function reserveReplyWindow(db: Firestore, userId: string, m: SocialMessage, now: number): Promise<boolean> {
  const ref = db.collection("social_reply_windows").doc(hash(`${userId}:${m.channel}:${m.senderId}`));
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const last = Number(snap.data()?.lastReplyAtMs || 0);
    if (snap.exists && now - last < REPLY_COOLDOWN_MS) return false;
    tx.set(ref, { userId, channel: m.channel, lastReplyAtMs: now });
    return true;
  });
}

export type SocialResult = { stored: boolean; replied: boolean; blocked?: string };

export async function handleSocialMessage(
  db: Firestore,
  m: SocialMessage,
  request: typeof fetch = fetch,
  now: number = Date.now()
): Promise<SocialResult> {
  const owner = await resolveOwner(db, m);
  if (!owner) return { stored: false, replied: false, blocked: "account_not_connected" };

  // Meta retries webhooks: each message id is processed once.
  const marker = db.collection("social_inbound_messages").doc(hash(`${m.channel}:${m.mid}`));
  try {
    await marker.create({ userId: owner.userId, channel: m.channel, senderId: m.senderId, receivedAt: new Date(now).toISOString() });
  } catch {
    return { stored: false, replied: false, blocked: "duplicate" };
  }

  const leadRef = db.collection("crm_leads").doc(hash(`${owner.userId}:${m.channel}:${m.senderId}`));
  let lead = (await leadRef.get()).data() as Lead | undefined;
  if (!lead) {
    const name = await senderName(m, owner.token, request);
    const q = assessLeadForm({ customer_message: m.text }, name);
    const hours = q.priority === "Hot" ? 1 : q.priority === "Warm" ? 6 : 24;
    try { lead = await saveLead(
      db,
      owner.userId,
      {
        name,
        notes: `First ${m.channel === "instagram" ? "Instagram" : "Messenger"} message: ${m.text}`,
        followUpAt: new Date(now + hours * 3600000).toISOString(),
        formAnswers: { customer_message: m.text },
      },
      undefined,
      undefined,
      { channel: m.channel, senderId: m.senderId }
    );
      await sendLeadAlert(db, owner.userId, `${m.channel}:${m.senderId}`, { source: m.channel === "instagram" ? "Instagram message" : "Messenger message", name, details: m.text });
    } catch (e: any) {
      // CRM plan expired or lead limit reached: nothing is stored or sent.
      if (e?.name === "CrmPlanError") return { stored: false, replied: false, blocked: e.code || "crm_plan" };
      throw e;
    }
  }

  const label = m.channel === "instagram" ? "Instagram" : "Messenger";
  const appendActivity = async (text: string) => {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(leadRef);
      if (!snap.exists) return;
      const at = new Date(now).toISOString();
      const activity = [...((snap.data()?.activity as Lead["activity"]) || []), { at, text }].slice(-200);
      tx.update(leadRef, { activity, lastInboundAt: at, updatedAt: at });
    });
  };
  await appendActivity(`${label} message: ${m.text}`);

  // Auto reply: only to a fresh customer message, with an active plan, no opt-out, and a matching rule.
  if (isOptOut(m.text)) {
    await leadRef.update({ doNotMessage: true });
    return { stored: true, replied: false, blocked: "opt_out" };
  }
  if ((lead as any)?.doNotMessage === true) return { stored: true, replied: false, blocked: "do_not_message" };
  if (now - m.timestamp > RESPONSE_WINDOW_MS) return { stored: true, replied: false, blocked: "outside_window" };
  const account = (await db.collection("users").doc(owner.userId).get()).data();
  if (!account || !accessState(account as any).active) return { stored: true, replied: false, blocked: "access_expired" };

  const rules = (await listEnabledAutomationRules(db, owner.userId)).filter((r) => r.actionType === "reply_text" && r.replyText);
  const rule = matchAutomationRule(rules, m.text);
  let text: string, ruleName: string;
  const message: any = {};
  if (!rule) {
    // No keyword rule: the AI chatbot answers when the customer turned it on.
    const ai = await aiChatbotReply(db, owner.userId, String((account as any).company_name || (account as any).name || ""), m.text, request, () => reserveAiReply(db, owner.userId, `${m.channel}:${m.senderId}`, now));
    if (!ai.text) return { stored: true, replied: false, blocked: ai.blocked === "ai_disabled" ? "no_rule" : ai.blocked };
    text = ai.text;
    ruleName = "AI chatbot";
  } else {
    if (!(await reserveReplyWindow(db, owner.userId, m, now))) return { stored: true, replied: false, blocked: "cooldown" };
    text = String(rule.replyText).replace(/\{\{name\}\}/gi, lead?.name || "there").replace(/\{\{phone\}\}/gi, "").slice(0, 1000);
    ruleName = rule.name;
    const buttons = (rule.buttons || []).filter(Boolean).slice(0, 3);
    if (buttons.length) message.quick_replies = buttons.map((b) => ({ content_type: "text", title: b.slice(0, 20), payload: b.slice(0, 1000) }));
  }
  message.text = text;

  const version = process.env.WHATSAPP_API_VERSION || "v26.0";
  const res = await request(`https://graph.facebook.com/${version}/${owner.pageId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${owner.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ recipient: { id: m.senderId }, messaging_type: "RESPONSE", message }),
    cache: "no-store",
  });
  if (!res.ok) {
    await appendActivity(`${label} auto-reply failed (${ruleName})`);
    return { stored: true, replied: false, blocked: "send_failed" };
  }
  await appendActivity(`${label} auto-reply sent (${ruleName}): ${text}`);
  if (rule) await markAutomationRun(db, rule).catch(() => {});
  return { stored: true, replied: true };
}
