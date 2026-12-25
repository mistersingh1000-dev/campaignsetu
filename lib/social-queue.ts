import type { Firestore } from "firebase-admin/firestore";
import { decryptCredential } from "./credential-crypto";
import { googleAccessToken, googleConnection, GoogleAuthError } from "./google-oauth";
import { publishToTwitter, type StoredSocialAccount } from "./social-accounts";
import { looksLikeSrt, MAX_SRT_BYTES, postProblems, timeProblem, type MediaInfo, type Platform, type PostKind } from "./social-post";
import { advanceMeta, PublishError, TryLater, type Media, type PostBody, type Progress, type Target } from "./social-publisher";
import { claimUpload, expireUploads, keepUploads, SocialRequestError, type BlobApi } from "./social-uploads";
import { finishYoutube, openYoutubeUpload, type YoutubeOptions } from "./youtube-upload";

export type PostStatus = "scheduled" | "publishing" | "published" | "partial" | "failed";
export type SocialPost = PostBody & {
  id: string;
  userId: string;
  targets: Record<string, Target>;
  status: PostStatus;
  publishAtMs: number | null;
  dueAtMs: number | null;
  lockedUntilMs: number;
  batchId: string | null;
  createdAtMs: number;
};
type Deps = { request?: typeof fetch; blob: BlobApi; now?: () => number; sleep?: (ms: number) => Promise<void> };

const DAY = 86_400_000;
const LOCK_MS = 6 * 60_000; // Longer than one run of the function (5 minutes).
const MAX_TRIES = 5;
const posts = (db: Firestore) => db.collection("social_queue");
const settled = (t: Target) => t.state === "done" || t.state === "failed";

/** What the whole post looks like, worked out from its accounts. */
export function summarize(targets: Record<string, Target>, publishAtMs: number | null, now: number): { status: PostStatus; dueAtMs: number | null } {
  const list = Object.values(targets);
  const open = list.filter((t) => !settled(t));
  const due = open.map((t) => t.dueAtMs).filter((v): v is number => v !== null);
  const dueAtMs = due.length ? Math.min(...due) : null;
  if (open.length) return { status: publishAtMs && publishAtMs > now ? "scheduled" : "publishing", dueAtMs };
  const done = list.filter((t) => t.state === "done").length;
  // A YouTube video waits at YouTube, so a finished upload can still be in the future.
  if (done === list.length) return { status: publishAtMs && publishAtMs > now ? "scheduled" : "published", dueAtMs: null };
  return { status: done ? "partial" : "failed", dueAtMs: null };
}

export const uploadIds = (post: Pick<SocialPost, "media" | "cover">) => [...post.media, ...(post.cover ? [post.cover] : [])].map((m) => m.uploadId).filter(Boolean);

function cleanInfo(raw: any): MediaInfo {
  const n = (value: unknown, max: number) => (Number(value) > 0 && Number(value) < max ? Number(value) : 0);
  const info: MediaInfo = { type: raw?.type === "video" ? "video" : "image", size: n(raw?.size, 1e12) };
  return info.type === "video" ? { ...info, seconds: n(raw?.seconds, 1e6), width: n(raw?.width, 1e5), height: n(raw?.height, 1e5) } : info;
}

const KINDS: PostKind[] = ["post", "reel", "story"];

export async function createPost(db: Firestore, userId: string, raw: any, origin: string, deps: Deps) {
  const now = deps.now?.() ?? Date.now();
  if (!/^[a-z0-9]{24}$/.test(String(raw?.key || ""))) throw new SocialRequestError("Invalid request.");
  const ref = posts(db).doc(String(raw.key));
  const earlier = (await ref.get()).data() as SocialPost | undefined;
  if (earlier) {
    // The first answer was lost on the way. The post is already saved.
    if (earlier.userId !== userId) throw new SocialRequestError("Invalid request.", 409);
    return { post: earlier, youtubeUpload: null };
  }
  const kind: PostKind = KINDS.includes(raw?.kind) ? raw.kind : "post";
  const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);
  const title = text(raw?.title, 200);
  const caption = text(raw?.caption, 10_000);
  const publishAtMs = raw?.publishAtMs == null ? null : Number(raw.publishAtMs);
  const infos: MediaInfo[] = (Array.isArray(raw?.media) ? raw.media : []).slice(0, 20).map(cleanInfo);
  const srt = raw?.srt?.text ? { text: String(raw.srt.text), locale: /^[a-z]{2}_[A-Z]{2}$/.test(raw.srt.locale) ? String(raw.srt.locale) : "hi_IN" } : null;
  if (srt && (Buffer.byteLength(srt.text) > MAX_SRT_BYTES || !looksLikeSrt(srt.text))) throw new SocialRequestError("SRT file sahi nahi hai.");

  // Accounts, each checked to belong to this customer.
  const wanted: string[] = [...new Set<string>((Array.isArray(raw?.accountIds) ? raw.accountIds : []).filter((v: unknown) => typeof v === "string" && /^[\w-]{1,200}$/.test(v)))].slice(0, 20);
  const chosen: { accountId: string; platform: Platform; name: string }[] = [];
  for (const id of wanted) {
    if (id === "youtube") {
      if (!(await googleConnection(db, userId, "youtube")).connected) throw new SocialRequestError("Pehle YouTube jodein.", 409);
      chosen.push({ accountId: id, platform: "youtube", name: "YouTube" });
      continue;
    }
    const account = (await db.collection("social_accounts").doc(id).get()).data() as StoredSocialAccount | undefined;
    if (!account || account.userId !== userId || !["facebook", "instagram", "twitter"].includes(account.platform)) throw new SocialRequestError("Ye account juda hua nahi hai.", 404);
    chosen.push({ accountId: id, platform: account.platform as Platform, name: account.username ? `@${account.username}` : account.accountName });
  }

  const platforms = chosen.map((c) => c.platform);
  const problem = postProblems({ kind, title, caption, media: infos, hasCover: Boolean(raw?.coverId), hasSrt: Boolean(srt) }, platforms).find((p) => p.must)?.text || timeProblem(publishAtMs, now);
  if (problem) throw new SocialRequestError(problem);

  // YouTube gets the file straight from the browser, so only the other platforms need a stored copy.
  const stored = platforms.some((p) => p !== "youtube");
  const claimed: string[] = [];
  try {
    const claim = async (id: unknown, wantVideo: boolean) => {
      const file = await claimUpload(db, userId, String(id || ""), ref.id, deps.blob);
      claimed.push(file.id);
      if (file.isVideo !== wantVideo) throw new SocialRequestError("Galat type ki file lagi hai.");
      return file;
    };
    const media: Media[] = [];
    for (const [i, info] of infos.entries()) {
      const file = stored ? await claim(raw.media[i]?.uploadId, info.type === "video") : null;
      media.push({ ...info, size: file?.size ?? info.size, uploadId: file?.id ?? "", url: file?.url ?? "" });
    }
    const coverFile = kind === "reel" && raw?.coverId ? await claim(raw.coverId, false) : null;
    const cover: Media | null = coverFile ? { type: "image", size: coverFile.size, uploadId: coverFile.id, url: coverFile.url } : null;

    const targets: Record<string, Target> = {};
    let youtubeUpload: { target: string; url: string } | null = null;
    for (const [i, account] of chosen.entries()) {
      const target: Target = { ...account, state: "waiting", step: {}, tries: 0, dueAtMs: publishAtMs ?? now, error: null, link: null, notes: [] };
      if (account.platform === "youtube") {
        const options: YoutubeOptions = { visibility: ["unlisted", "private"].includes(raw?.youtube?.visibility) ? raw.youtube.visibility : "public", madeForKids: raw?.youtube?.madeForKids === true };
        try {
          const token = await googleAccessToken(db, userId, "youtube", deps.request);
          const contentType = raw.media[0]?.contentType === "video/quicktime" ? "video/quicktime" : "video/mp4";
          const url = await openYoutubeUpload(token, { title, description: caption, publishAtMs, size: infos[0].size, contentType, origin, ...options }, deps.request);
          youtubeUpload = { target: `t${i}`, url };
          Object.assign(target, { state: "uploading", dueAtMs: now + DAY });
        } catch (error: any) {
          const known = error instanceof PublishError || error instanceof TryLater || error instanceof GoogleAuthError;
          Object.assign(target, { state: "failed", dueAtMs: null, error: known ? error.message : "YouTube se connection nahi hua. Dobara try karein." });
        }
      }
      targets[`t${i}`] = target;
    }
    const batchId = /^[\w-]{1,60}$/.test(String(raw?.batchId || "")) ? String(raw.batchId) : null;
    const post: SocialPost = { id: ref.id, userId, kind, title, caption, media, cover, srt, targets, ...summarize(targets, publishAtMs, now), publishAtMs, lockedUntilMs: 0, batchId, createdAtMs: now };
    await ref.create(post);
    return { post, youtubeUpload };
  } catch (error) {
    await expireUploads(db, claimed, now);
    throw error;
  }
}

export async function getPost(db: Firestore, userId: string, id: string): Promise<SocialPost> {
  const post = /^[A-Za-z0-9]{1,40}$/.test(id) ? ((await posts(db).doc(id).get()).data() as SocialPost | undefined) : undefined;
  if (!post || post.userId !== userId) throw new SocialRequestError("Ye post nahi mili.", 404);
  return post;
}

export async function listPosts(db: Firestore, userId: string): Promise<SocialPost[]> {
  const found = await posts(db).where("userId", "==", userId).get();
  const now = Date.now();
  return found.docs.map((d) => d.data() as SocialPost).map((p) => ({ ...p, status: summarize(p.targets, p.publishAtMs, now).status })).sort((a, b) => (b.publishAtMs ?? b.createdAtMs) - (a.publishAtMs ?? a.createdAtMs)).slice(0, 200);
}

/** Changes accounts of a post in one safe step and works out its status again. */
async function change(db: Firestore, id: string, now: number, edit: (post: SocialPost) => Partial<SocialPost> | void): Promise<SocialPost> {
  const ref = posts(db).doc(id);
  return db.runTransaction(async (tx) => {
    const post = (await tx.get(ref)).data() as SocialPost | undefined;
    if (!post) throw new SocialRequestError("Ye post nahi mili.", 404);
    const extra = edit(post) || {};
    const next = { ...post, ...extra };
    const update = { ...extra, targets: next.targets, ...summarize(next.targets, next.publishAtMs, now) };
    tx.update(ref, update);
    return { ...next, ...update };
  });
}

const VIDEO_ID = /^[A-Za-z0-9_-]{6,20}$/;

/** The browser reports how its direct YouTube upload went. */
export async function reportYoutube(db: Firestore, userId: string, id: string, videoId: unknown, now = Date.now()) {
  await getPost(db, userId, id);
  return change(db, id, now, (post) => {
    const target = Object.values(post.targets).find((t) => t.platform === "youtube" && t.state === "uploading");
    if (!target) throw new SocialRequestError("YouTube upload pehle hi khatam ho chuka hai.", 409);
    if (typeof videoId === "string" && VIDEO_ID.test(videoId)) {
      const extras = Boolean(post.cover || post.srt);
      Object.assign(target, { state: extras ? "waiting" : "done", dueAtMs: extras ? now : null, link: `https://youtu.be/${videoId}` });
      target.step.videoId = videoId;
    } else Object.assign(target, { state: "failed", dueAtMs: null, error: "YouTube par video upload poora nahi hua. Ye video dobara daalein." });
  });
}

const busy = (post: SocialPost, now: number) => post.lockedUntilMs > now;

export async function retryPost(db: Firestore, userId: string, id: string, now = Date.now()) {
  const post = await getPost(db, userId, id);
  // A failed YouTube upload needs the file from the customer's phone again.
  const again = (t: Target) => t.state === "failed" && (t.platform !== "youtube" || t.step.videoId);
  if (!Object.values(post.targets).some(again)) throw new SocialRequestError("Dobara try karne ke liye kuch nahi hai. YouTube ke liye video dobara daalein.", 409);
  if (!(await keepUploads(db, uploadIds(post)))) throw new SocialRequestError("File ab server par nahi hai. Post dobara banayein.", 410);
  return change(db, id, now, (current) => {
    if (busy(current, now)) throw new SocialRequestError("Post abhi ja rahi hai. Thoda rukein.", 409);
    Object.values(current.targets).filter(again).forEach((t) => Object.assign(t, { state: "waiting", tries: 0, error: null, dueAtMs: Math.max(now, current.publishAtMs || 0) }));
  });
}

export async function reschedulePost(db: Firestore, userId: string, id: string, publishAtMs: number | null, now = Date.now()) {
  await getPost(db, userId, id);
  const problem = timeProblem(publishAtMs, now);
  if (problem) throw new SocialRequestError(problem);
  return change(db, id, now, (post) => {
    if (busy(post, now) || post.status !== "scheduled") throw new SocialRequestError("Ye post ab badli nahi ja sakti.", 409);
    if (Object.values(post.targets).some((t) => t.platform === "youtube")) throw new SocialRequestError("YouTube wale video ka time YouTube Studio me badlein.", 409);
    Object.values(post.targets).filter((t) => !settled(t)).forEach((t) => { t.dueAtMs = publishAtMs ?? now; });
    return { publishAtMs };
  });
}

export async function deletePost(db: Firestore, userId: string, id: string, now = Date.now()) {
  await getPost(db, userId, id);
  const ref = posts(db).doc(id);
  const post = await db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data() as SocialPost;
    if (busy(current, now)) throw new SocialRequestError("Post abhi ja rahi hai. Thoda rukein.", 409);
    tx.delete(ref);
    return current;
  });
  await expireUploads(db, uploadIds(post), now);
}

async function advance(db: Firestore, post: SocialPost, target: Target, save: () => Promise<void>, deps: Deps): Promise<Progress> {
  if (target.state === "uploading") throw new PublishError("YouTube par video upload poora nahi hua. Ye video dobara daalein.");
  if (target.platform === "youtube") return finishYoutube(target, await googleAccessToken(db, post.userId, "youtube", deps.request), post, save, deps.request);
  const account = (await db.collection("social_accounts").doc(target.accountId).get()).data() as StoredSocialAccount | undefined;
  const token = account?.userId === post.userId ? decryptCredential(account.encryptedToken) : null;
  if (!account || !token) throw new PublishError("Ye account ab juda hua nahi hai. \"Accounts\" me dobara jodein.");
  if (target.platform !== "twitter") return advanceMeta(target, account.accountId, token, post, save, deps.request);
  const sentBefore = target.step.sent === true;
  target.step.sent = !sentBefore;
  if (sentBefore) throw new PublishError("X par post hui ya nahi, pakka nahi pata. X kholkar dekhein. Na dikhe tabhi dobara try karein.");
  await save();
  await publishToTwitter(account, { text: post.caption }).catch((error: any) => {
    target.step.sent = false;
    throw new PublishError(`X: ${String(error?.message || "post nahi hui").slice(0, 200)}`);
  });
  return "done";
}

async function runTarget(db: Firestore, post: SocialPost, key: string, deadline: number, deps: Deps) {
  const now = deps.now ?? Date.now;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  const target = structuredClone(post.targets[key]);
  const save = async () => { await change(db, post.id, now(), (p) => { p.targets[key] = target; }); };
  try {
    while ((await advance(db, post, target, save, deps)) === "wait") {
      if (now() + 10_000 > deadline) {
        // Still processing. The next run goes on from the saved step.
        target.step.waitingSinceMs ||= now();
        if (now() - target.step.waitingSinceMs > DAY / 4) throw new PublishError("Video bahut der tak process nahi hua. Dobara try karein.");
        return await save();
      }
      await sleep(8_000);
    }
    Object.assign(target, { state: "done", dueAtMs: null, error: null });
  } catch (error: any) {
    delete target.step.waitingSinceMs;
    const known = error instanceof PublishError || error instanceof GoogleAuthError;
    if (!known && !(error instanceof TryLater)) console.error("Social publish failed", target.platform, error?.message || error);
    if (known) Object.assign(target, { state: "failed", dueAtMs: null, error: error.message });
    else {
      const later = error instanceof TryLater ? error : new TryLater("Connection toot gaya.", 10 * 60_000);
      if (later.counts) target.tries += 1;
      if (target.tries >= MAX_TRIES) Object.assign(target, { state: "failed", dueAtMs: null, error: `${later.message} Kai baar try kiya, par post nahi hui.` });
      else Object.assign(target, { dueAtMs: now() + later.waitMs, error: later.message });
    }
  }
  await save();
}

async function claim(db: Firestore, id: string, now: number): Promise<SocialPost | null> {
  const ref = posts(db).doc(id);
  return db.runTransaction(async (tx) => {
    const post = (await tx.get(ref)).data() as SocialPost | undefined;
    if (!post || post.dueAtMs === null || post.dueAtMs > now || busy(post, now)) return null;
    tx.update(ref, { lockedUntilMs: now + LOCK_MS });
    return post;
  });
}

/** Sends every post whose time has come. Safe to run twice at once: a post is worked on by one run only. */
export async function runDuePosts(db: Firestore, deps: Deps, budgetMs = 240_000): Promise<number> {
  const now = deps.now ?? Date.now;
  const deadline = now() + budgetMs;
  const seen = new Set<string>();
  for (;;) {
    const due = await posts(db).where("dueAtMs", "<=", now()).limit(50).get();
    const next = due.docs.filter((d) => !seen.has(d.id) && typeof d.data().dueAtMs === "number").slice(0, 8);
    if (!next.length || now() + 45_000 > deadline) return seen.size;
    await Promise.all(next.map(async (doc) => {
      seen.add(doc.id);
      const post = await claim(db, doc.id, now());
      if (!post) return;
      const keys = Object.keys(post.targets).filter((k) => !settled(post.targets[k]) && post.targets[k].dueAtMs !== null && post.targets[k].dueAtMs! <= now());
      await Promise.all(keys.map((key) => runTarget(db, post, key, deadline, deps)));
      const after = await change(db, post.id, now(), () => ({ lockedUntilMs: 0 }));
      const open = Object.values(after.targets).some((t) => !settled(t));
      const failed = Object.values(after.targets).some((t) => t.state === "failed");
      // Files of a failed post stay two days, so "try again" works.
      if (!open) await expireUploads(db, uploadIds(after), now() + (failed ? 2 * DAY : 0));
    }));
  }
}
