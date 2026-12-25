import type { Firestore } from "firebase-admin/firestore";
import { createHash } from "node:crypto";
import { getAiKey } from "./ai-keys";

/**
 * AI chatbot: answers customer messages that no keyword rule matched.
 *
 * Two ways to pay for it, chosen by the customer:
 * - "own_key": the customer's own Gemini / ChatGPT / Claude API key, shared with the
 *   website/app maker (billed by that company). The chatbot stays off until turned on.
 * - "credits": the platform's AI key, paid for with AI credits bought on this site
 *   (1 credit = 1 AI reply). Needs AI_PLATFORM_PROVIDER + AI_PLATFORM_API_KEY on the server.
 */

export type AiChatProvider = "gemini" | "openai" | "claude";
export type AiChatSource = "own_key" | "credits";
export type AiChatSettings = {
  enabled: boolean;
  source: AiChatSource;
  provider: AiChatProvider | null;
  businessInfo: string;
  language: string;
  updatedAt?: string;
};

export const AI_CHAT_PROVIDERS: { id: AiChatProvider; name: string; keyUrl: string; keyHint: string }[] = [
  { id: "gemini", name: "Gemini (Google)", keyUrl: "https://aistudio.google.com/apikey", keyHint: "AIza…" },
  { id: "openai", name: "ChatGPT (OpenAI)", keyUrl: "https://platform.openai.com/api-keys", keyHint: "sk-…" },
  { id: "claude", name: "Claude (Anthropic)", keyUrl: "https://platform.claude.com/settings/keys", keyHint: "sk-ant-…" },
];

/** Small, cheap models for short chat replies. Override per provider with env. */
export function chatModel(provider: AiChatProvider): string {
  if (provider === "gemini") return process.env.AI_CHAT_MODEL_GEMINI || "gemini-3.8-flash";
  if (provider === "openai") return process.env.AI_CHAT_MODEL_OPENAI || "gpt-6-luna";
  return process.env.AI_CHAT_MODEL_CLAUDE || "claude-haiku-5-5";
}

export const isProvider = (v: unknown): v is AiChatProvider => v === "gemini" || v === "openai" || v === "claude";
export const CREDITS_PER_REPLY = 1;
const MAX_REPLY_CHARS = 900;

const settingsRef = (db: Firestore, userId: string) => db.collection("ai_chatbot_settings").doc(userId);
const walletRef = (db: Firestore, userId: string) => db.collection("ai_credit_wallets").doc(userId);

export function platformAi(): { provider: AiChatProvider; apiKey: string } | null {
  const provider = process.env.AI_PLATFORM_PROVIDER;
  const apiKey = process.env.AI_PLATFORM_API_KEY;
  return isProvider(provider) && apiKey ? { provider, apiKey } : null;
}

export async function getAiChatSettings(db: Firestore, userId: string): Promise<AiChatSettings> {
  const d = (await settingsRef(db, userId).get()).data() || {};
  return {
    enabled: d.enabled === true,
    source: d.source === "credits" ? "credits" : "own_key",
    provider: isProvider(d.provider) ? d.provider : null,
    businessInfo: String(d.businessInfo || "").slice(0, 4000),
    language: String(d.language || "Hinglish").slice(0, 40),
    updatedAt: d.updatedAt,
  };
}

export async function saveAiChatSettings(db: Firestore, userId: string, input: Partial<AiChatSettings>) {
  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (typeof input.enabled === "boolean") updates.enabled = input.enabled;
  if (input.source === "own_key" || input.source === "credits") updates.source = input.source;
  if (input.provider === null || isProvider(input.provider)) updates.provider = input.provider;
  if (typeof input.businessInfo === "string") updates.businessInfo = input.businessInfo.slice(0, 4000);
  if (typeof input.language === "string") updates.language = input.language.slice(0, 40);
  await settingsRef(db, userId).set(updates, { merge: true });
  return getAiChatSettings(db, userId);
}

export async function creditBalance(db: Firestore, userId: string): Promise<number> {
  return Number((await walletRef(db, userId).get()).data()?.balance || 0);
}

/** Adds (or with a negative amount removes) credits. Idempotent when a reference is given. */
export async function addCredits(db: Firestore, userId: string, amount: number, reason: string, reference?: string) {
  const ref = walletRef(db, userId);
  const entryRef = reference ? db.collection("ai_credit_ledger").doc(reference) : db.collection("ai_credit_ledger").doc();
  return db.runTransaction(async (tx) => {
    if (reference && (await tx.get(entryRef)).exists) return { balance: Number((await tx.get(ref)).data()?.balance || 0), duplicate: true };
    const current = Number((await tx.get(ref)).data()?.balance || 0);
    const balance = Math.max(0, current + Math.trunc(amount));
    tx.set(ref, { userId, balance, updatedAt: new Date().toISOString() }, { merge: true });
    tx.set(entryRef, { userId, amount: Math.trunc(amount), reason: reason.slice(0, 200), balanceAfter: balance, createdAt: new Date().toISOString() });
    return { balance, duplicate: false };
  });
}

/** Takes credits for one reply. False when the balance is too low. */
export async function spendCredits(db: Firestore, userId: string, amount = CREDITS_PER_REPLY): Promise<boolean> {
  const ref = walletRef(db, userId);
  return db.runTransaction(async (tx) => {
    const current = Number((await tx.get(ref)).data()?.balance || 0);
    if (current < amount) return false;
    tx.set(ref, { userId, balance: current - amount, spent: Number((await tx.get(ref)).data()?.spent || 0) + amount, updatedAt: new Date().toISOString() }, { merge: true });
    return true;
  });
}

export function systemPrompt(s: Pick<AiChatSettings, "businessInfo" | "language">, businessName: string): string {
  return [
    `You are the customer support assistant for "${businessName || "this business"}", replying on WhatsApp / Messenger / Instagram.`,
    `Reply in ${s.language || "the customer's language"}, short and friendly (max 3 sentences), plain text, no markdown.`,
    "Only use the business information below. If you don't know (price, stock, timing not listed), say a team member will reply soon and ask for their name and requirement.",
    "Never invent prices, offers, phone numbers or links. Never ask for passwords, OTPs or payment details.",
    "Business information:",
    s.businessInfo || "(not provided)",
  ].join("\n");
}

export class AiChatError extends Error {
  constructor(message: string, public code: string) {
    super(message);
  }
}

/** One short, non-streaming completion. */
export async function callAiChat(
  provider: AiChatProvider,
  apiKey: string,
  system: string,
  message: string,
  request: typeof fetch = fetch
): Promise<string> {
  const model = chatModel(provider);
  const signal = AbortSignal.timeout(15000);
  let res: Response;
  if (provider === "openai") {
    res = await request("https://api.openai.com/v1/chat/completions", {
      method: "POST", signal,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, max_completion_tokens: 300, messages: [{ role: "system", content: system }, { role: "user", content: message }] }),
    });
  } else if (provider === "claude") {
    res = await request("https://api.anthropic.com/v1/messages", {
      method: "POST", signal,
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
      body: JSON.stringify({ model, max_tokens: 300, system, messages: [{ role: "user", content: message }] }),
    });
  } else {
    res = await request(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST", signal,
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: message }] }], generationConfig: { maxOutputTokens: 300 } }),
    });
  }
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = String(data?.error?.message || "");
    if (res.status === 401 || res.status === 403 || /api key/i.test(detail)) throw new AiChatError("AI key sahi nahi hai ya model ki permission nahi hai.", "bad_key");
    if (res.status === 402 || res.status === 429 || /quota|credit|billing/i.test(detail)) throw new AiChatError("AI account me credit/limit khatam hai.", "no_quota");
    throw new AiChatError("AI se jawab nahi aaya. Thodi der baad try karein.", "ai_failed");
  }
  const text =
    provider === "openai" ? data?.choices?.[0]?.message?.content :
    provider === "claude" ? (data?.content || []).filter((c: any) => c?.type === "text").map((c: any) => c.text).join("") :
    (data?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text || "").join("");
  const clean = String(text || "").replace(/\s+\n/g, "\n").trim().slice(0, MAX_REPLY_CHARS);
  if (!clean) throw new AiChatError("AI ne khali jawab diya.", "empty");
  return clean;
}

export type AiReplyResult = { text: string; source: AiChatSource; blocked?: undefined } | { text: null; blocked: string };

/**
 * Builds an AI reply for a message no keyword rule matched. Never throws:
 * a failure returns { text: null, blocked } so normal message capture continues.
 */
export async function aiChatbotReply(
  db: Firestore,
  userId: string,
  businessName: string,
  inbound: string,
  request: typeof fetch = fetch,
  /** Rate-limit reservation, checked only when the chatbot is on. */
  reserve?: () => Promise<boolean>
): Promise<AiReplyResult> {
  const text = String(inbound || "").trim().slice(0, 2000);
  if (!text) return { text: null, blocked: "empty_message" };
  const s = await getAiChatSettings(db, userId);
  if (!s.enabled) return { text: null, blocked: "ai_disabled" };
  if (reserve && !(await reserve())) return { text: null, blocked: "ai_rate_limit" };
  let provider: AiChatProvider, apiKey: string;
  if (s.source === "own_key") {
    // The key the customer connected once for all AI features (ai_connections).
    const key = await getAiKey(db, userId, s.provider || undefined);
    if (!key) return { text: null, blocked: "no_ai_key" };
    ({ provider, apiKey } = key);
  } else {
    const platform = platformAi();
    if (!platform) return { text: null, blocked: "platform_ai_not_configured" };
    if (!(await spendCredits(db, userId))) return { text: null, blocked: "no_credits" };
    ({ provider, apiKey } = platform);
  }
  try {
    const reply = await callAiChat(provider, apiKey, systemPrompt(s, businessName), text, request);
    return { text: reply, source: s.source };
  } catch (e: any) {
    if (s.source === "credits") await addCredits(db, userId, CREDITS_PER_REPLY, "refund: AI reply failed").catch(() => {});
    await settingsRef(db, userId).set({ lastError: String(e?.message || "AI failed").slice(0, 200), lastErrorAt: new Date().toISOString() }, { merge: true }).catch(() => {});
    return { text: null, blocked: e?.code || "ai_failed" };
  }
}

const AI_MIN_GAP_MS = 20_000;
const AI_DAILY_CAP = 40;

/**
 * Rate limit for AI replies in one conversation: at most one every 20 seconds
 * and 40 per day, so a bot loop or a spammer cannot drain the customer's key
 * or credits. Atomic across concurrent webhook deliveries.
 */
export async function reserveAiReply(db: Firestore, userId: string, conversationKey: string, now = Date.now()): Promise<boolean> {
  const ref = db.collection("ai_reply_windows").doc(createHash("sha256").update(userId + "\0" + conversationKey).digest("hex"));
  const day = new Date(now).toISOString().slice(0, 10);
  return db.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() || {};
    const last = Number(d.lastAt || 0);
    const count = d.day === day ? Number(d.count || 0) : 0;
    if ((last > 0 && now - last < AI_MIN_GAP_MS) || count >= AI_DAILY_CAP) return false;
    tx.set(ref, { userId, day, count: count + 1, lastAt: now });
    return true;
  });
}
