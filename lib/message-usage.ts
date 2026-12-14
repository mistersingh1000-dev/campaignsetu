import type { Firestore } from "firebase-admin/firestore";

/**
 * Per-message usage metering for reselling the WhatsApp Business Platform.
 *
 * Meta reports pricing on each message status webhook (`status.pricing`).
 * We record every message once (keyed by its WhatsApp message id), keep a
 * monthly counter per customer and estimate the customer's bill from
 * admin-editable per-category rates plus a platform margin.
 */

export const USAGE_CATEGORIES = [
  "marketing",
  "utility",
  "authentication",
  "service",
  "other",
] as const;
export type UsageCategory = (typeof USAGE_CATEGORIES)[number];

export type CategoryCounts = Record<UsageCategory, number>;

export type MonthlyUsage = {
  userId: string;
  month: string; // YYYY-MM (UTC)
  total: CategoryCounts; // every metered message
  billable: CategoryCounts; // messages Meta marked billable
  updatedAt: string;
};

export type MessageRates = {
  currency: string;
  /** Meta's base price per billable message, by category. */
  base: CategoryCounts;
  /** Platform margin added on top of the base price, in percent. */
  markupPercent: number;
  updatedAt: string | null;
  updatedBy: string | null;
};

const USAGE = "message_usage";
const EVENTS = "message_usage_events";
const SETTINGS = "platform_settings";
const RATES_DOC = "message_rates";

/**
 * Starting values only. Meta changes prices; the administrator must check the
 * current India rate card and save the real values from Admin → Message Usage.
 */
export const DEFAULT_RATES: MessageRates = {
  currency: "INR",
  base: { marketing: 0.86, utility: 0.115, authentication: 0.115, service: 0, other: 0 },
  markupPercent: 20,
  updatedAt: null,
  updatedBy: null,
};

export function emptyCounts(): CategoryCounts {
  return { marketing: 0, utility: 0, authentication: 0, service: 0, other: 0 };
}

export function normalizeCategory(value: unknown): UsageCategory {
  const v = String(value || "").toLowerCase();
  if (v.startsWith("marketing")) return "marketing";
  if (v.startsWith("utility")) return "utility";
  if (v.startsWith("authentication")) return "authentication";
  if (v === "service") return "service";
  return "other";
}

export function monthKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 7);
}

export function usageDocId(userId: string, month: string): string {
  return `${userId.trim().toLowerCase()}__${month}`;
}

export type MeteredStatus = { id: string; category: UsageCategory; billable: boolean };

/** Returns the metering facts of a WhatsApp status webhook, or null if it is not meterable. */
export function meterFromStatus(status: any): MeteredStatus | null {
  if (!status?.id || !status?.pricing) return null;
  if (String(status.status || "") === "failed") return null;
  const pricing = status.pricing;
  const category = normalizeCategory(pricing.category);
  const billable = pricing.billable === true || pricing.billable === "true";
  return { id: String(status.id), category, billable };
}

/**
 * Records a message once. Meta sends pricing on several statuses (sent,
 * delivered, read) and retries webhooks, so the message id is the idempotency key.
 * Returns true when the message was counted now.
 */
export async function recordMessageUsage(
  db: Firestore,
  userId: string,
  status: any,
  now: Date = new Date()
): Promise<boolean> {
  const metered = meterFromStatus(status);
  if (!metered || !userId) return false;

  const month = monthKey(now);
  const eventRef = db.collection(EVENTS).doc(metered.id);
  const usageRef = db.collection(USAGE).doc(usageDocId(userId, month));

  return db.runTransaction(async (tx) => {
    const existing = await tx.get(eventRef);
    if (existing.exists) return false;
    const current = await tx.get(usageRef);
    const data = (current.exists ? current.data() : null) as Partial<MonthlyUsage> | null;
    const total = { ...emptyCounts(), ...(data?.total || {}) };
    const billable = { ...emptyCounts(), ...(data?.billable || {}) };
    total[metered.category] += 1;
    if (metered.billable) billable[metered.category] += 1;

    tx.create(eventRef, {
      userId: userId.trim().toLowerCase(),
      month,
      category: metered.category,
      billable: metered.billable,
      createdAt: now.toISOString(),
    });
    tx.set(usageRef, {
      userId: userId.trim().toLowerCase(),
      month,
      total,
      billable,
      updatedAt: now.toISOString(),
    });
    return true;
  });
}

function cleanNumber(value: unknown, fallback: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(n, max);
}

export function sanitizeRates(input: any, current: MessageRates = DEFAULT_RATES): MessageRates {
  const base = emptyCounts();
  for (const c of USAGE_CATEGORIES) {
    base[c] = Math.round(cleanNumber(input?.base?.[c], current.base[c], 1000) * 10000) / 10000;
  }
  return {
    currency: String(input?.currency || current.currency || "INR").toUpperCase().slice(0, 3),
    base,
    markupPercent: cleanNumber(input?.markupPercent, current.markupPercent, 500),
    updatedAt: current.updatedAt,
    updatedBy: current.updatedBy,
  };
}

export async function getMessageRates(db: Firestore): Promise<MessageRates> {
  const snap = await db.collection(SETTINGS).doc(RATES_DOC).get();
  if (!snap.exists) return DEFAULT_RATES;
  const data = snap.data() as any;
  return { ...sanitizeRates(data, DEFAULT_RATES), updatedAt: data?.updatedAt || null, updatedBy: data?.updatedBy || null };
}

export async function saveMessageRates(db: Firestore, input: any, adminEmail: string): Promise<MessageRates> {
  const current = await getMessageRates(db);
  const next = { ...sanitizeRates(input, current), updatedAt: new Date().toISOString(), updatedBy: adminEmail };
  await db.collection(SETTINGS).doc(RATES_DOC).set(next);
  return next;
}

/** Customer price per billable message in each category (base + margin). */
export function customerRates(rates: MessageRates): CategoryCounts {
  const out = emptyCounts();
  for (const c of USAGE_CATEGORIES) {
    out[c] = Math.round(rates.base[c] * (1 + rates.markupPercent / 100) * 10000) / 10000;
  }
  return out;
}

export type UsageEstimate = { metaCost: number; customerCharge: number; margin: number };

export function estimateUsage(usage: Pick<MonthlyUsage, "billable">, rates: MessageRates): UsageEstimate {
  const priced = customerRates(rates);
  let metaCost = 0;
  let customerCharge = 0;
  for (const c of USAGE_CATEGORIES) {
    const n = Number(usage.billable?.[c] || 0);
    metaCost += n * rates.base[c];
    customerCharge += n * priced[c];
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  return { metaCost: round(metaCost), customerCharge: round(customerCharge), margin: round(customerCharge - metaCost) };
}

export function recentMonths(count: number, now: Date = new Date()): string[] {
  const out: string[] = [];
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  for (let i = 0; i < count; i++) {
    out.push(monthKey(d));
    d.setUTCMonth(d.getUTCMonth() - 1);
  }
  return out;
}

function toUsage(userId: string, month: string, data: any): MonthlyUsage {
  return {
    userId,
    month,
    total: { ...emptyCounts(), ...(data?.total || {}) },
    billable: { ...emptyCounts(), ...(data?.billable || {}) },
    updatedAt: data?.updatedAt || "",
  };
}

export async function listUserUsage(db: Firestore, userId: string, months = 6): Promise<MonthlyUsage[]> {
  const id = userId.trim().toLowerCase();
  const keys = recentMonths(months);
  const snaps = await Promise.all(keys.map((m) => db.collection(USAGE).doc(usageDocId(id, m)).get()));
  return snaps.map((s, i) => toUsage(id, keys[i], s.exists ? s.data() : null));
}

export async function listMonthUsage(db: Firestore, month: string): Promise<MonthlyUsage[]> {
  const snap = await db.collection(USAGE).where("month", "==", month).get();
  return snap.docs.map((d) => {
    const data = d.data() as any;
    return toUsage(String(data?.userId || ""), month, data);
  });
}
