import type { Firestore } from "firebase-admin/firestore";
import { decryptCredential, encryptCredential } from "./credential-crypto";
import { adChecks, adReadiness, cleanAdDraft, type AdConnection, type AdDraftInput, type AdStatus } from "./ad-maker";
import { MAX_IMAGE_CHARS } from "./ad-limits";
import { createAdOnMeta, graphClient, MetaAdError, pauseAd, readAdAccount, startAd, type Graph, type PublishedAd } from "./meta-ads";

/** Ad account connection and saved ads of one workspace. userId is the account email, as in the CRM. */

const SNAPSHOT_MS = 10 * 60 * 1000;
const LOCK_MS = 3 * 60 * 1000;
export { MAX_IMAGE_CHARS };

export class AdStoreError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
    this.name = "AdStoreError";
  }
}

export type SavedAd = {
  id: string;
  userId: string;
  name: string;
  status: AdStatus;
  input: AdDraftInput;
  meta: PublishedAd | null;
  accountId: string | null;
  startedAt: string | null;
  lastError: string | null;
  lockedAtMs: number;
  createdAt: string;
  updatedAt: string;
};

const connections = (db: Firestore) => db.collection("ad_connections");
const ads = (db: Firestore) => db.collection("ad_drafts");
const images = (db: Firestore) => db.collection("ad_images");

export async function saveAdConnection(db: Firestore, userId: string, accountId: string, token: string, request: typeof fetch = fetch) {
  const snapshot = await readAdAccount(graphClient(token, request), accountId);
  await connections(db).doc(userId).set({
    userId, accountId, token: encryptCredential(token), snapshot: JSON.stringify(snapshot),
    snapshotAtMs: Date.now(), connectedAt: new Date().toISOString(),
  });
}

export async function removeAdConnection(db: Firestore, userId: string) {
  await connections(db).doc(userId).delete();
}

export async function adGraph(db: Firestore, userId: string, request: typeof fetch = fetch): Promise<{ graph: Graph; accountId: string } | null> {
  const data = (await connections(db).doc(userId).get()).data();
  const token = decryptCredential(data?.token || null);
  return data?.accountId && token ? { graph: graphClient(token, request), accountId: String(data.accountId) } : null;
}

export async function getAdConnection(db: Firestore, userId: string, fresh = false, request: typeof fetch = fetch): Promise<AdConnection> {
  const ref = connections(db).doc(userId);
  const data = (await ref.get()).data();
  if (!data?.accountId) return { connected: false, pages: [] };
  let snapshot = JSON.parse(data.snapshot || "{}");
  if (fresh || Date.now() - Number(data.snapshotAtMs || 0) > SNAPSHOT_MS) {
    const link = await adGraph(db, userId, request);
    try {
      if (!link) throw new MetaAdError("Token missing", 190);
      snapshot = await readAdAccount(link.graph, link.accountId);
      await ref.update({ snapshot: JSON.stringify(snapshot), snapshotAtMs: Date.now() });
    } catch (error) {
      if (!(error instanceof MetaAdError)) throw error;
      // An expired token must show as a failed check; a passing Meta error keeps the last known state.
      if (error.code === 190) snapshot = { ...snapshot, tokenValid: false };
    }
  }
  const linked = await db.collection("crm_facebook_pages").where("userId", "==", userId).get();
  const inCrm = new Set(linked.docs.filter((d) => d.data().status === "subscribed").map((d) => d.id));
  return { ...snapshot, connected: true, accountId: data.accountId, pages: (snapshot.pages || []).map((p: any) => ({ ...p, leadsInCrm: inCrm.has(p.id) })) };
}

const adName = (input: AdDraftInput, given: unknown) =>
  String(given || "").replace(/\s+/g, " ").trim().slice(0, 80) ||
  { whatsapp: "WhatsApp ad", leads: "Lead form ad", engagement: "Engagement ad", "": "Naya ad" }[input.goal];

export function cleanImage(value: unknown): string {
  const raw = String(value || "").replace(/^data:image\/jpeg;base64,/, "");
  if (raw.length > MAX_IMAGE_CHARS) throw new AdStoreError("Photo bahut badi hai. Chhoti photo chunein.");
  // JPEG files always start with FF D8 FF, which is "/9j/" in base64.
  if (!raw.startsWith("/9j/") || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) throw new AdStoreError("Photo JPEG format me honi chahiye.");
  return raw;
}

export async function createAd(db: Firestore, userId: string, copyOf?: string): Promise<SavedAd> {
  const source = copyOf ? await getAd(db, userId, copyOf) : null;
  const input = cleanAdDraft(source?.input);
  const now = new Date().toISOString();
  const ref = ads(db).doc();
  const ad: SavedAd = {
    id: ref.id, userId, name: source ? `${source.name} (copy)`.slice(0, 80) : "Naya ad", status: "draft", input, meta: null,
    accountId: null, startedAt: null, lastError: null, lockedAtMs: 0, createdAt: now, updatedAt: now,
  };
  const image = source ? (await images(db).doc(source.id).get()).data() : null;
  if (image?.data) await images(db).doc(ref.id).set({ userId, data: image.data });
  await ref.set(ad);
  return ad;
}

export async function getAd(db: Firestore, userId: string, id: string): Promise<SavedAd> {
  const ad = /^[A-Za-z0-9]{1,40}$/.test(id) ? ((await ads(db).doc(id).get()).data() as SavedAd | undefined) : undefined;
  if (!ad || ad.userId !== userId) throw new AdStoreError("Ye ad nahi mila.", 404);
  return ad;
}

export async function getAdImage(db: Firestore, userId: string, id: string): Promise<string | null> {
  const image = (await images(db).doc(id).get()).data();
  return image?.userId === userId ? String(image.data) : null;
}

export async function listAds(db: Firestore, userId: string): Promise<SavedAd[]> {
  const found = await ads(db).where("userId", "==", userId).get();
  return found.docs.map((d) => d.data() as SavedAd).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateAd(db: Firestore, userId: string, id: string, body: any): Promise<SavedAd> {
  await getAd(db, userId, id);
  const image = body?.image ? cleanImage(body.image) : null;
  const input = cleanAdDraft(body?.input);
  if (image) await images(db).doc(id).set({ userId, data: image });
  return db.runTransaction(async (tx) => {
    const ref = ads(db).doc(id);
    const current = (await tx.get(ref)).data() as SavedAd;
    if (current.status !== "draft") throw new AdStoreError("Ye ad Meta par ban chuka hai. Badlaav ke liye iski copy banayein.", 409);
    const change = { input, name: adName(input, body?.name), updatedAt: new Date().toISOString() };
    tx.update(ref, change);
    return { ...current, ...change };
  });
}

export async function deleteAd(db: Firestore, userId: string, id: string) {
  const ad = await getAd(db, userId, id);
  if (ad.status !== "draft") throw new AdStoreError("Meta par bana hua ad yahan se delete nahi hota. Use rok dein.", 409);
  await Promise.all([ads(db).doc(id).delete(), images(db).doc(id).delete()]);
}

/** Builds the ad on Meta, paused. Every check runs again here with live account data. */
export async function publishAd(db: Firestore, userId: string, id: string, request: typeof fetch = fetch): Promise<SavedAd> {
  await getAd(db, userId, id);
  const ref = ads(db).doc(id);
  const now = Date.now();
  // Only one request may build this ad, so a double tap cannot create two campaigns.
  const ad = await db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data() as SavedAd;
    const stale = current.status === "publishing" && now - current.lockedAtMs > LOCK_MS;
    if (current.status !== "draft" && !stale) throw new AdStoreError(current.status === "publishing" ? "Ad ban raha hai. Thoda rukein." : "Ye ad Meta par pehle hi ban chuka hai.", 409);
    tx.update(ref, { status: "publishing", lockedAtMs: now });
    return current;
  });
  try {
    const [link, connection, image] = await Promise.all([adGraph(db, userId, request), getAdConnection(db, userId, true, request), getAdImage(db, userId, id)]);
    const pending = adChecks(ad.input, connection).filter((c) => c.must && !c.ok);
    if (pending.length || !adReadiness(adChecks(ad.input, connection)).ready) throw new AdStoreError(`Abhi baaki hai: ${pending.map((c) => c.label).join(", ")}`);
    if (!link || !image) throw new AdStoreError("Photo ya ad account nahi mila. Dobara lagayein.");
    const page = connection.pages.find((p) => p.id === ad.input.pageId)!;
    const meta = await createAdOnMeta(link.graph, link.accountId, connection.currency || "INR", ad.input, image, page.instagramId, ad.name, now);
    const change = { status: "ready" as const, meta, accountId: link.accountId, lastError: null, lockedAtMs: 0, updatedAt: new Date().toISOString() };
    await ref.update(change);
    return { ...ad, ...change };
  } catch (error: any) {
    const known = error instanceof AdStoreError || error instanceof MetaAdError;
    await ref.update({ status: "draft", lockedAtMs: 0, lastError: known ? error.message : "Meta se connection nahi hua. Dobara try karein." });
    throw error;
  }
}

/** The account the ad was built in must still be the connected one. */
export async function publishedAd(db: Firestore, userId: string, id: string, request: typeof fetch = fetch) {
  const ad = await getAd(db, userId, id);
  if (!ad.meta) throw new AdStoreError("Ye ad abhi Meta par nahi bana.", 409);
  const link = await adGraph(db, userId, request);
  if (!link) throw new AdStoreError("Ad account connected nahi hai.", 409);
  if (link.accountId !== ad.accountId) throw new AdStoreError("Ye ad dusre ad account me bana tha. Wahi account connect karein.", 409);
  return { ad, meta: ad.meta, graph: link.graph };
}

export async function setAdRunning(db: Firestore, userId: string, id: string, run: boolean, request: typeof fetch = fetch): Promise<SavedAd> {
  const { ad, meta, graph } = await publishedAd(db, userId, id, request);
  const now = Date.now();
  if (run) await startAd(graph, meta, ad.input.days, !ad.startedAt, now);
  else await pauseAd(graph, meta);
  const change = { status: (run ? "active" : "paused") as AdStatus, startedAt: ad.startedAt || (run ? new Date(now).toISOString() : null), updatedAt: new Date(now).toISOString() };
  await ads(db).doc(id).update(change);
  return { ...ad, ...change };
}
