import type { Firestore } from "firebase-admin/firestore";
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from "./social-post";

/**
 * Photos and videos wait in Vercel Blob until they are posted, then they are
 * deleted. Going over the free Blob quota blocks the store for 30 days, so
 * space is reserved here before a file may be uploaded.
 */

const GB = 1024 ** 3;
const DAY = 86_400_000;
const PATH = /^social\/([a-z0-9]{24})\.(mp4|mov|jpg)$/;
export const CONTENT_TYPE: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime", jpg: "image/jpeg" };

export class SocialRequestError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
    this.name = "SocialRequestError";
  }
}

export type StoredUpload = {
  userId: string;
  pathname: string;
  size: number;
  url: string | null;
  postId: string | null;
  expiresAtMs: number | null;
};
export type BlobApi = {
  head: (urlOrPathname: string) => Promise<{ url: string; pathname: string; size: number }>;
  del: (urlOrPathname: string) => Promise<void>;
};

const uploads = (db: Firestore) => db.collection("social_uploads");
const usage = (db: Firestore) => db.collection("social_storage").doc("usage");
const limit = (name: string, fallback: number) => (Number(process.env[name]) > 0 ? Number(process.env[name]) : fallback) * GB;
const monthOf = (now: number) => new Date(now).toISOString().slice(0, 7);

export const storageReady = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

/** Books space for one file. `copies` is how many platforms will download it. */
export async function reserveUpload(db: Firestore, userId: string, pathname: string, size: number, copies: number, now = Date.now()) {
  const match = PATH.exec(pathname);
  if (!match) throw new SocialRequestError("File ka naam sahi nahi hai.");
  const [, id, extension] = match;
  const max = extension === "jpg" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
  if (!Number.isInteger(size) || size <= 0 || size > max) throw new SocialRequestError(extension === "jpg" ? "Photo 8 MB se chhoti honi chahiye." : "Video 200 MB se chhota hona chahiye.");
  const transfer = size * Math.min(4, Math.max(1, Math.round(copies) || 1));
  await db.runTransaction(async (tx) => {
    const [state, existing] = await Promise.all([tx.get(usage(db)), tx.get(uploads(db).doc(id))]);
    if (existing.exists) throw new SocialRequestError("Ye file pehle hi upload ho rahi hai.", 409);
    const data = state.data() || {};
    const month = monthOf(now);
    const stored = Number(data.storedBytes) || 0;
    const sent = data.month === month ? Number(data.transferBytes) || 0 : 0;
    if (stored + size > limit("SOCIAL_STORAGE_GB", 0.9)) throw new SocialRequestError("Abhi storage bhari hui hai. Pehle wale videos post hote hi jagah khaali ho jaati hai. Thodi der baad try karein ya kam videos daalein.", 507);
    if (sent + transfer > limit("SOCIAL_TRANSFER_GB", 9)) throw new SocialRequestError("Is mahine ki upload limit poori ho gayi hai. Support se baat karein.", 507);
    tx.set(usage(db), { storedBytes: stored + size, month, transferBytes: sent + transfer });
    const record: StoredUpload = { userId, pathname, size, url: null, postId: null, expiresAtMs: now + DAY };
    tx.set(uploads(db).doc(id), record);
  });
  return { maximumSizeInBytes: size, allowedContentTypes: [CONTENT_TYPE[extension]] };
}

/** Checks that the file really arrived, belongs to this customer and is not used by another post. */
export async function claimUpload(db: Firestore, userId: string, id: string, postId: string, blob: BlobApi): Promise<{ id: string; url: string; size: number; isVideo: boolean }> {
  const ref = /^[a-z0-9]{24}$/.test(id) ? uploads(db).doc(id) : null;
  const found = ref ? ((await ref.get()).data() as StoredUpload | undefined) : undefined;
  if (!ref || !found || found.userId !== userId) throw new SocialRequestError("Upload ki hui file nahi mili. Dobara upload karein.", 404);
  const file = await blob.head(found.pathname).catch(() => null);
  if (!file || file.pathname !== found.pathname) throw new SocialRequestError("File poori upload nahi hui. Dobara upload karein.", 409);
  await db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data() as StoredUpload | undefined;
    if (!current || current.postId) throw new SocialRequestError("Ye file kisi aur post me lagi hai.", 409);
    tx.update(ref, { postId, url: file.url, expiresAtMs: null });
  });
  return { id, url: file.url, size: file.size, isVideo: !found.pathname.endsWith(".jpg") };
}

export async function expireUploads(db: Firestore, ids: string[], atMs: number) {
  await Promise.all(ids.map((id) => uploads(db).doc(id).update({ expiresAtMs: atMs }).catch(() => undefined)));
}

export async function keepUploads(db: Firestore, ids: string[]): Promise<boolean> {
  const refs = ids.map((id) => uploads(db).doc(id));
  return db.runTransaction(async (tx) => {
    const found = await Promise.all(refs.map((ref) => tx.get(ref)));
    if (found.some((snap) => !snap.exists)) return false;
    refs.forEach((ref) => tx.update(ref, { expiresAtMs: null }));
    return true;
  });
}

/** Deletes files that were posted, or never used within a day. */
export async function cleanUploads(db: Firestore, blob: BlobApi, now = Date.now()): Promise<number> {
  const due = await uploads(db).where("expiresAtMs", "<=", now).limit(100).get();
  let removed = 0;
  for (const doc of due.docs) {
    const data = doc.data() as StoredUpload;
    if (typeof data.expiresAtMs !== "number") continue;
    try {
      await blob.del(data.pathname);
    } catch (error: any) {
      if (error?.name !== "BlobNotFoundError") continue; // Try again on the next run.
    }
    await db.runTransaction(async (tx) => {
      const [state, current] = await Promise.all([tx.get(usage(db)), tx.get(doc.ref)]);
      if (!current.exists) return;
      tx.set(usage(db), { ...state.data(), storedBytes: Math.max(0, (Number(state.data()?.storedBytes) || 0) - data.size) });
      tx.delete(doc.ref);
      removed++;
    });
  }
  return removed;
}

