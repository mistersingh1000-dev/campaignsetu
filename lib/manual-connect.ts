import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Manual API connection: each customer uses their OWN Meta app and pastes its
 * IDs, permanent token and App Secret. Webhooks from the customer's app are
 * signed with the customer's App Secret, so signature checks must accept the
 * platform secret or the secret of the account the payload belongs to.
 */

export function newVerifyToken(): string {
  return "cs_" + randomBytes(18).toString("hex");
}

export function hashVerifyToken(token: string): string {
  return createHash("sha256").update(String(token)).digest("hex");
}

export function validSignature(rawBody: string, signature: string | null, secret: string | null | undefined): boolean {
  if (!secret || !signature?.startsWith("sha256=")) return false;
  const expected = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** True when the signature matches any of the candidate secrets. */
export function signedByAny(rawBody: string, signature: string | null, secrets: (string | null | undefined)[]): boolean {
  return secrets.some((s) => validSignature(rawBody, signature, s));
}

export const isNumericId = (v: unknown) => /^\d{5,30}$/.test(String(v || "").trim());
export const isAppSecret = (v: unknown) => /^[a-f0-9]{32}$/i.test(String(v || "").trim());
export const isAccessToken = (v: unknown) => /^[A-Za-z0-9._|-]{50,1000}$/.test(String(v || "").trim());

/** Public webhook callback for the site (from NEXT_PUBLIC_SITE_URL). */
export function webhookUrl(path: string): string {
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://lasmediaagency.online";
  return new URL(path, site).toString();
}
