import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import { decryptCredential, encryptCredential } from "./credential-crypto";

/**
 * One Google sign-in for every Google feature. Each product asks only for its
 * own scopes and keeps its own token, so connecting one never changes another.
 */

export const GOOGLE_PRODUCTS = {
  ads: { scopes: ["https://www.googleapis.com/auth/adwords"], next: "/dashboard/google-ads" },
  business: { scopes: ["https://www.googleapis.com/auth/business.manage"], next: "/dashboard/google-maps" },
  youtube: { scopes: ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.force-ssl"], next: "/dashboard/social" },
} as const;
export type GoogleProduct = keyof typeof GOOGLE_PRODUCTS;
export type GoogleResult = "connected" | "cancelled" | "error" | "missing_permission" | "not_configured";

export const GOOGLE_STATE_COOKIE = "google_oauth_state";
const STATE_TTL_MS = 15 * 60 * 1000;
const EXPIRY_MARGIN_MS = 2 * 60 * 1000;

/** The customer has to sign in with Google (again) before this can work. */
export class GoogleAuthError extends Error {
  constructor(message = "Google se dobara sign in karein.") {
    super(message);
    this.name = "GoogleAuthError";
  }
}

export const isGoogleProduct = (value: unknown): value is GoogleProduct => typeof value === "string" && Object.hasOwn(GOOGLE_PRODUCTS, value);
export const googleConfigured = () => Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET && process.env.NEXT_PUBLIC_SITE_URL);

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const redirectUri = () => new URL("/api/google/callback", process.env.NEXT_PUBLIC_SITE_URL).toString();
const connection = (db: Firestore, userId: string, product: GoogleProduct) => db.collection("google_connections").doc(`${userId}:${product}`);

/** Only pages of our own dashboard are allowed as the place to return to. */
export function safeNext(value: unknown, product: GoogleProduct): string {
  const path = String(value || "");
  return /^\/dashboard(\/[A-Za-z0-9_-]+)*$/.test(path) ? path : GOOGLE_PRODUCTS[product].next;
}

export async function beginGoogleAuth(db: Firestore, userId: string, product: GoogleProduct, next: string) {
  const state = randomBytes(32).toString("hex");
  const verifier = randomBytes(48).toString("base64url");
  await db.collection("google_oauth_states").doc(hash(state)).create({ userId, product, next, verifier, expiresAtMs: Date.now() + STATE_TTL_MS });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: GOOGLE_PRODUCTS[product].scopes.join(" "),
    state,
    // Without both of these Google does not return a refresh token on a repeat sign-in.
    access_type: "offline",
    prompt: "consent select_account",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  return { state, url: url.toString() };
}

async function consumeState(db: Firestore, userId: string, state: string, cookie: string) {
  if (!/^[a-f0-9]{64}$/.test(state) || !/^[a-f0-9]{64}$/.test(cookie)) return null;
  if (!timingSafeEqual(Buffer.from(state), Buffer.from(cookie))) return null;
  const ref = db.collection("google_oauth_states").doc(hash(state));
  return db.runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data();
    if (!data || data.userId !== userId || !isGoogleProduct(data.product) || !(data.expiresAtMs > Date.now())) return null;
    tx.delete(ref);
    return { product: data.product, next: String(data.next), verifier: String(data.verifier) };
  });
}

async function tokenRequest(params: Record<string, string>, request: typeof fetch) {
  const response = await request("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_OAUTH_CLIENT_ID || "", client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET || "", ...params }).toString(),
    cache: "no-store",
  });
  return { ok: response.ok, data: await response.json().catch(() => ({})) };
}

/** Finishes the sign-in and says where to send the customer and what happened. */
export async function completeGoogleAuth(
  db: Firestore,
  userId: string,
  input: { code: string; state: string; cookie: string },
  request: typeof fetch = fetch
): Promise<{ next: string; result: GoogleResult }> {
  const saved = await consumeState(db, userId, input.state, input.cookie);
  if (!saved) return { next: "/dashboard", result: "error" };
  if (!input.code) return { next: saved.next, result: "cancelled" };
  const { ok, data } = await tokenRequest({ grant_type: "authorization_code", code: input.code, redirect_uri: redirectUri(), code_verifier: saved.verifier }, request);
  if (!ok || !data.access_token || !data.refresh_token) return { next: saved.next, result: "error" };
  // Google lets people untick a permission on the consent screen.
  const granted = new Set(String(data.scope || "").split(" "));
  if (!GOOGLE_PRODUCTS[saved.product].scopes.every((s) => granted.has(s))) return { next: saved.next, result: "missing_permission" };
  await connection(db, userId, saved.product).set({
    userId,
    product: saved.product,
    refreshToken: encryptCredential(String(data.refresh_token)),
    accessToken: encryptCredential(String(data.access_token)),
    accessExpiresAtMs: Date.now() + (Number(data.expires_in) || 0) * 1000,
    needsReconnect: false,
    connectedAt: new Date().toISOString(),
  });
  return { next: saved.next, result: "connected" };
}

export async function googleConnection(db: Firestore, userId: string, product: GoogleProduct) {
  const data = (await connection(db, userId, product).get()).data();
  return { connected: Boolean(data) && data!.needsReconnect !== true, needsReconnect: data?.needsReconnect === true, connectedAt: data?.connectedAt ? String(data.connectedAt) : null };
}

/** A working access token, refreshed when needed. Throws GoogleAuthError when the customer must sign in. */
export async function googleAccessToken(db: Firestore, userId: string, product: GoogleProduct, request: typeof fetch = fetch): Promise<string> {
  const ref = connection(db, userId, product);
  const data = (await ref.get()).data();
  if (!data) throw new GoogleAuthError("Pehle Google se sign in karein.");
  if (data.needsReconnect) throw new GoogleAuthError();
  const current = decryptCredential(data.accessToken);
  if (current && Number(data.accessExpiresAtMs) - EXPIRY_MARGIN_MS > Date.now()) return current;
  const refreshToken = decryptCredential(data.refreshToken);
  if (!refreshToken) throw new GoogleAuthError();
  const { ok, data: fresh } = await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken }, request);
  if (!ok || !fresh.access_token) {
    // Anything else (network, Google down) is temporary and must not disconnect the customer.
    if (fresh.error !== "invalid_grant") throw new Error("Google token refresh failed");
    await ref.update({ needsReconnect: true });
    throw new GoogleAuthError();
  }
  await ref.update({ accessToken: encryptCredential(String(fresh.access_token)), accessExpiresAtMs: Date.now() + (Number(fresh.expires_in) || 0) * 1000 });
  return String(fresh.access_token);
}

/** Forgets one product. Revoking at Google would end every product's access, so that waits for the last one. */
export async function removeGoogleConnection(db: Firestore, userId: string, product: GoogleProduct, request: typeof fetch = fetch) {
  const ref = connection(db, userId, product);
  const data = (await ref.get()).data();
  if (!data) return;
  await ref.delete();
  const others = await db.collection("google_connections").where("userId", "==", userId).limit(1).get();
  if (!others.empty) return;
  const token = decryptCredential(data.refreshToken);
  if (token) await request("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }).toString() }).catch(() => null);
}
