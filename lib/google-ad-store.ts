import type { Firestore } from "firebase-admin/firestore";
import { AdStoreError, cleanImage } from "./ad-store";
import {
  cleanGoogleAd, googleChecks, type GoogleAccount, type GoogleAdInput, type GoogleAdsConnection, type GoogleAdStatus, type GoogleChannel,
} from "./google-ad-maker";
import { createOnGoogle, endDate, googleAdsClient, GoogleAdsError, localDate, readAccountDetails, readGoogleAccounts, readGoogleResults, setCampaign, type GoogleApi } from "./google-ads";
import { googleAccessToken, GoogleAuthError, googleConfigured, googleConnection, removeGoogleConnection } from "./google-oauth";

/** Google Ads account choice and saved Google and YouTube ads of one workspace. userId is the account email. */

const SNAPSHOT_MS = 10 * 60 * 1000;
const LOCK_MS = 3 * 60 * 1000;

export type GoogleSavedAd = {
  id: string;
  userId: string;
  channel: GoogleChannel;
  name: string;
  status: GoogleAdStatus;
  input: GoogleAdInput;
  campaign: string | null;
  account: GoogleAccount | null;
  startedAt: string | null;
  endsOn: string | null;
  lastError: string | null;
  lockedAtMs: number;
  createdAt: string;
  updatedAt: string;
};

const accounts = (db: Firestore) => db.collection("google_ad_accounts");
const ads = (db: Firestore) => db.collection("google_ad_drafts");
const logos = (db: Firestore) => db.collection("google_ad_logos");

async function token(db: Firestore, userId: string, request: typeof fetch) {
  try {
    return await googleAccessToken(db, userId, "ads", request);
  } catch (error) {
    if (error instanceof GoogleAuthError) throw new AdStoreError(error.message, 409);
    throw error;
  }
}

export async function getGoogleConnection(db: Firestore, userId: string, fresh = false, request: typeof fetch = fetch): Promise<GoogleAdsConnection> {
  const link = await googleConnection(db, userId, "ads");
  const none: GoogleAdsConnection = { configured: googleConfigured(), signedIn: link.connected, needsReconnect: link.needsReconnect, problem: null, accounts: [], account: null, hasPayment: null, youtubeMinimum: null };
  if (!link.connected) return none;
  const ref = accounts(db).doc(userId);
  const saved = (await ref.get()).data();
  // A new sign-in may be a different Google email, so its accounts are read again.
  const usable = saved && saved.connectedAt === link.connectedAt;
  if (usable && !fresh && Date.now() - Number(saved.snapshotAtMs) < SNAPSHOT_MS) return { ...none, ...JSON.parse(saved.snapshot) };
  try {
    const access = await token(db, userId, request);
    const found = await readGoogleAccounts(access, request);
    const account = found.accounts.find((a) => a.id === saved?.accountId) || (found.accounts.length === 1 ? found.accounts[0] : null);
    const details = account ? await readAccountDetails(googleAdsClient(access, account.loginId, request), account) : { hasPayment: null, youtubeMinimum: null };
    const snapshot = { ...found, account, ...details };
    await ref.set({ userId, accountId: account?.id || saved?.accountId || null, connectedAt: link.connectedAt, snapshot: JSON.stringify(snapshot), snapshotAtMs: Date.now() });
    return { ...none, ...snapshot };
  } catch (error) {
    if (!(error instanceof AdStoreError)) throw error;
    const now = await googleConnection(db, userId, "ads");
    const known = usable && error instanceof GoogleAdsError ? JSON.parse(saved.snapshot) : {};
    return { ...none, ...known, signedIn: now.connected, needsReconnect: now.needsReconnect, problem: error.message };
  }
}

export async function chooseGoogleAccount(db: Firestore, userId: string, accountId: string, request: typeof fetch = fetch) {
  const current = await getGoogleConnection(db, userId, false, request);
  if (!current.accounts.some((a) => a.id === accountId)) throw new AdStoreError("Ye ad account aapki list me nahi hai.");
  await accounts(db).doc(userId).update({ accountId, snapshotAtMs: 0 });
  return getGoogleConnection(db, userId, true, request);
}

export async function disconnectGoogleAds(db: Firestore, userId: string, request: typeof fetch = fetch) {
  await removeGoogleConnection(db, userId, "ads", request);
  await accounts(db).doc(userId).delete();
}

/** API access to the chosen account. */
export async function googleApi(db: Firestore, userId: string, request: typeof fetch = fetch): Promise<GoogleApi> {
  const { account } = await getGoogleConnection(db, userId, false, request);
  return googleAdsClient(await token(db, userId, request), account?.loginId || null, request);
}

const DEFAULT_NAME = { search: "Google ad", youtube: "YouTube ad" };

export async function createGoogleAd(db: Firestore, userId: string, channel: GoogleChannel, copyOf?: string): Promise<GoogleSavedAd> {
  const source = copyOf ? await getGoogleAd(db, userId, copyOf) : null;
  if (source && source.channel !== channel) throw new AdStoreError("Ye ad dusre type ka hai.");
  const now = new Date().toISOString();
  const ref = ads(db).doc();
  const ad: GoogleSavedAd = {
    id: ref.id, userId, channel, name: source ? `${source.name} (copy)`.slice(0, 80) : DEFAULT_NAME[channel], status: "draft", input: cleanGoogleAd(channel, source?.input),
    campaign: null, account: null, startedAt: null, endsOn: null, lastError: null, lockedAtMs: 0, createdAt: now, updatedAt: now,
  };
  const logo = source ? await getGoogleLogo(db, userId, source.id) : null;
  if (logo) await logos(db).doc(ref.id).set({ userId, data: logo });
  await ref.set(ad);
  return ad;
}

export async function getGoogleAd(db: Firestore, userId: string, id: string): Promise<GoogleSavedAd> {
  const ad = /^[A-Za-z0-9]{1,40}$/.test(id) ? ((await ads(db).doc(id).get()).data() as GoogleSavedAd | undefined) : undefined;
  if (!ad || ad.userId !== userId) throw new AdStoreError("Ye ad nahi mila.", 404);
  return ad;
}

export async function getGoogleLogo(db: Firestore, userId: string, id: string): Promise<string | null> {
  const logo = (await logos(db).doc(id).get()).data();
  return logo?.userId === userId ? String(logo.data) : null;
}

export async function listGoogleAds(db: Firestore, userId: string, channel: GoogleChannel): Promise<GoogleSavedAd[]> {
  const found = await ads(db).where("userId", "==", userId).get();
  return found.docs.map((d) => d.data() as GoogleSavedAd).filter((a) => a.channel === channel).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateGoogleAd(db: Firestore, userId: string, id: string, body: any): Promise<GoogleSavedAd> {
  const saved = await getGoogleAd(db, userId, id);
  const logo = body?.logo ? cleanImage(body.logo) : null;
  if (logo) await logos(db).doc(id).set({ userId, data: logo });
  const input = cleanGoogleAd(saved.channel, body?.input);
  const name = String(body?.name || "").replace(/\s+/g, " ").trim().slice(0, 80) || DEFAULT_NAME[saved.channel];
  return db.runTransaction(async (tx) => {
    const ref = ads(db).doc(id);
    const current = (await tx.get(ref)).data() as GoogleSavedAd;
    if (current.status !== "draft") throw new AdStoreError("Ye ad Google par ban chuka hai. Badlaav ke liye iski copy banayein.", 409);
    const change = { input, name, updatedAt: new Date().toISOString() };
    tx.update(ref, change);
    return { ...current, ...change };
  });
}

export async function deleteGoogleAd(db: Firestore, userId: string, id: string) {
  const ad = await getGoogleAd(db, userId, id);
  if (ad.status !== "draft") throw new AdStoreError("Google par bana hua ad yahan se delete nahi hota. Use rok dein.", 409);
  await Promise.all([ads(db).doc(id).delete(), logos(db).doc(id).delete()]);
}

/** Builds the ad in the customer's Google Ads account, paused. Every check runs again with live account data. */
export async function publishGoogleAd(db: Firestore, userId: string, id: string, request: typeof fetch = fetch): Promise<GoogleSavedAd> {
  await getGoogleAd(db, userId, id);
  const ref = ads(db).doc(id);
  const now = Date.now();
  // Only one request may build this ad, so a double tap cannot create two campaigns.
  const ad = await db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data() as GoogleSavedAd;
    const stale = current.status === "publishing" && now - current.lockedAtMs > LOCK_MS;
    if (current.status !== "draft" && !stale) throw new AdStoreError(current.status === "publishing" ? "Ad ban raha hai. Thoda rukein." : "Ye ad Google par pehle hi ban chuka hai.", 409);
    tx.update(ref, { status: "publishing", lockedAtMs: now });
    return current;
  });
  try {
    const [connection, logo] = await Promise.all([getGoogleConnection(db, userId, true, request), getGoogleLogo(db, userId, id)]);
    const pending = googleChecks(ad.channel, ad.input, connection).filter((c) => c.must && !c.ok);
    if (pending.length) throw new AdStoreError(`Abhi baaki hai: ${pending.map((c) => c.label).join(", ")}`);
    if (ad.channel === "youtube" && !logo) throw new AdStoreError("Logo nahi mila. Dobara lagayein.");
    const account = connection.account!;
    const api = googleAdsClient(await token(db, userId, request), account.loginId, request);
    const campaign = await createOnGoogle(api, ad.channel, ad.input, account, ad.name, logo, now);
    const change = { status: "ready" as const, campaign, account, lastError: null, lockedAtMs: 0, updatedAt: new Date().toISOString() };
    await ref.update(change);
    return { ...ad, ...change };
  } catch (error: any) {
    await ref.update({ status: "draft", lockedAtMs: 0, lastError: error instanceof AdStoreError ? error.message : "Google se connection nahi hua. Dobara try karein." });
    throw error;
  }
}

/** The account the ad lives in must still be reachable with the current sign-in. */
async function published(db: Firestore, userId: string, id: string, request: typeof fetch) {
  const ad = await getGoogleAd(db, userId, id);
  if (!ad.campaign || !ad.account) throw new AdStoreError("Ye ad abhi Google par nahi bana.", 409);
  const connection = await getGoogleConnection(db, userId, false, request);
  if (!connection.signedIn) throw new AdStoreError("Google se dobara sign in karein.", 409);
  const account = connection.accounts.find((a) => a.id === ad.account!.id);
  if (!account) throw new AdStoreError(connection.problem || `Ye ad "${ad.account.name}" account me bana tha. Usi Google email se sign in karein.`, 409);
  return { ad, campaign: ad.campaign, account, api: googleAdsClient(await token(db, userId, request), account.loginId, request) };
}

export async function setGoogleAdRunning(db: Firestore, userId: string, id: string, run: boolean, request: typeof fetch = fetch, now = Date.now()): Promise<GoogleSavedAd> {
  const { ad, campaign, account, api } = await published(db, userId, id, request);
  if (run && ad.endsOn && ad.endsOn < localDate(account.timeZone, now)) throw new AdStoreError("Is ad ke din poore ho gaye. Dobara chalane ke liye copy banayein.", 409);
  // The first start counts the chosen days from today, not from when the ad was built.
  const endsOn = run && !ad.startedAt ? endDate(ad.input.days, account.timeZone, now) : ad.endsOn;
  await setCampaign(api, account.id, campaign, run ? "ENABLED" : "PAUSED", run && !ad.startedAt ? endsOn! : undefined);
  const change = { status: (run ? "active" : "paused") as GoogleAdStatus, startedAt: ad.startedAt || (run ? new Date(now).toISOString() : null), endsOn, updatedAt: new Date(now).toISOString() };
  await ads(db).doc(id).update(change);
  return { ...ad, ...change };
}

export async function googleAdResults(db: Firestore, userId: string, id: string, request: typeof fetch = fetch) {
  const { campaign, account, api } = await published(db, userId, id, request);
  return { ...(await readGoogleResults(api, account.id, campaign)), currency: account.currency };
}
