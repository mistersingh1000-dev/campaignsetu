import type { Firestore } from "firebase-admin/firestore";
import { decryptCredential, encryptCredential } from "./credential-crypto";

/**
 * Customer AI API keys, shared by every AI feature (chatbot, website/app maker).
 * Same collection and document shape as lib/maker/store.ts:
 * ai_connections/{email}_{provider} = { userId, provider, key (encrypted), ending, connectedAt }.
 * When both exist, keep one implementation and point the other at it.
 */
export type AiKeyProvider = "gemini" | "openai" | "claude";
const ORDER: AiKeyProvider[] = ["gemini", "openai", "claude"];
const ref = (db: Firestore, userId: string, provider: AiKeyProvider) => db.collection("ai_connections").doc(`${userId}_${provider}`);

export async function listAiKeys(db: Firestore, userId: string): Promise<{ provider: AiKeyProvider; ending: string }[]> {
  const found = await Promise.all(ORDER.map((p) => ref(db, userId, p).get()));
  return found.flatMap((d) => { const data = d.data(); return data ? [{ provider: data.provider as AiKeyProvider, ending: String(data.ending || "") }] : []; });
}

export async function getAiKey(db: Firestore, userId: string, provider?: AiKeyProvider): Promise<{ provider: AiKeyProvider; apiKey: string } | null> {
  const id = provider || (await listAiKeys(db, userId))[0]?.provider;
  const apiKey = id ? decryptCredential((await ref(db, userId, id).get()).data()?.key || null) : null;
  return id && apiKey ? { provider: id, apiKey } : null;
}

/** Stores a key the caller has already checked with the provider. */
export async function storeAiKey(db: Firestore, userId: string, provider: AiKeyProvider, key: string) {
  await ref(db, userId, provider).set({ userId, provider, key: encryptCredential(key), ending: key.slice(-4), connectedAt: new Date().toISOString() });
}

export async function removeAiKey(db: Firestore, userId: string, provider: AiKeyProvider) {
  await ref(db, userId, provider).delete();
}
