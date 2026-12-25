import { createHash } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import type { AppUser } from "./db";
import { decryptCredential, encryptCredential } from "./credential-crypto";
import { isAccessToken } from "./manual-connect";
import { readPages } from "./social-publisher";
import { SocialRequestError } from "./social-uploads";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");

/** Tokens the customer already pasted in Channels or Ad Maker, so most people paste nothing here. */
export async function savedMetaTokens(db: Firestore, user: AppUser): Promise<string[]> {
  const ads = (await db.collection("ad_connections").doc(user.email).get()).data();
  const channel = user.wa_connection_mode === "manual" ? decryptCredential(user.wa_token) : null;
  return [...new Set([decryptCredential(ads?.token || null), channel].filter((t): t is string => Boolean(t)))];
}

/** Links every Page of the token, and the Instagram account of each Page. */
export async function connectMetaAccounts(db: Firestore, user: AppUser, pasted: string, request: typeof fetch = fetch) {
  if (pasted && !isAccessToken(pasted)) throw new SocialRequestError("Permanent token poora paste karein (EAA se shuru hota hai).");
  const tokens = pasted ? [pasted] : await savedMetaTokens(db, user);
  if (!tokens.length) throw new SocialRequestError("Permanent token paste karein.");
  let found: Awaited<ReturnType<typeof readPages>> | null = null;
  let problem: Error | null = null;
  for (const token of tokens) {
    try {
      const result = await readPages(token, request);
      if (!found || (result.pages.length && (!found.pages.length || result.missing.length < found.missing.length))) found = result;
    } catch (error: any) {
      problem = error;
    }
  }
  if (!found) throw new SocialRequestError(problem?.message || "Meta se connection nahi hua.", 502);
  if (!found.pages.length) throw new SocialRequestError("Is token par koi Page nahi mila. System user ko Page par Full control dein.");
  if (found.missing.length) throw new SocialRequestError(`Token me ye permissions nahi hain: ${found.missing.join(", ")}. Guide ke Part 8 se naya token banayein.`);

  const updatedAt = new Date().toISOString();
  const save = (platform: "facebook" | "instagram", accountId: string, name: string, username: string | null, token: string, pageId: string) =>
    db.collection("social_accounts").doc(`${hash(user.email)}_${platform}_${accountId}`).set({
      userId: user.email, platform, accountId, accountName: name.slice(0, 120), username, encryptedToken: encryptCredential(token), metaPageId: pageId, status: "connected", updatedAt,
    });
  for (const page of found.pages) {
    const name = String(page.name || "Facebook Page");
    await save("facebook", String(page.id), name, null, page.access_token, String(page.id));
    const ig = page.instagram_business_account;
    if (/^\d+$/.test(String(ig?.id || ""))) await save("instagram", String(ig.id), String(ig.name || ig.username || name), ig.username ? String(ig.username) : null, page.access_token, String(page.id));
  }
  return found.pages.length;
}
