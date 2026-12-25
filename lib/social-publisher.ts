import { facebookVideoMode, type MediaInfo, type Platform, type PostKind } from "./social-post";

/**
 * Publishes one post on one account, in small saved steps. A video can take
 * minutes to process, so a run may stop anywhere and the next run continues.
 * The one thing that must never happen is posting twice: every final call is
 * marked before it is sent.
 */

export type Media = MediaInfo & { uploadId: string; url: string };
export type Srt = { text: string; locale: string };
export type TargetState = "uploading" | "waiting" | "done" | "failed";
export type Target = {
  accountId: string;
  platform: Platform;
  name: string;
  state: TargetState;
  step: Record<string, any>;
  tries: number;
  dueAtMs: number | null;
  error: string | null;
  link: string | null;
  notes: string[];
};
export type PostBody = { kind: PostKind; title: string; caption: string; media: Media[]; cover: Media | null; srt: Srt | null };

/** Stops this account's post. The customer sees the message and can retry. */
export class PublishError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PublishError";
  }
}
/** Nothing is wrong with the post. Try again after some time. */
export class TryLater extends Error {
  constructor(message: string, public waitMs: number, public counts = true) {
    super(message);
    this.name = "TryLater";
  }
}

const MINUTE = 60_000;
const HELP: Record<number, string> = {
  190: "Facebook token expire ya band ho gaya hai. \"Accounts\" me Page dobara jodein.",
  10: "Token me post karne ki permission nahi hai. Naya token pages_manage_posts aur instagram_content_publish ke saath banayein.",
  200: "Page par post karne ki permission nahi hai. System user ko Page par Full control dein aur token me pages_manage_posts tick karein.",
  100: "Meta ne file ya details accept nahi ki.",
  368: "Meta ne abhi is account ko post karne se roka hua hai.",
  1363040: "Video ka shape Facebook reel ke liye sahi nahi hai (9:16 chahiye).",
  1363127: "Video ki quality Facebook reel ke liye kam hai (540x960 se badi chahiye).",
  1363128: "Facebook reel 3 se 90 second ki hoti hai.",
  1363129: "Video 24 se 60 fps ka hona chahiye.",
  2207026: "Instagram ne video ka format nahi liya. MP4 (H.264) me export karein.",
  2207009: "Instagram ne photo ka shape nahi liya.",
  2207050: "Instagram account abhi restricted hai. Instagram app me check karein.",
};
// 4, 17, 32, 613 and 80002 are request limits. 2207042 is Instagram's daily post limit.
const LIMIT = new Set([4, 9, 17, 32, 613, 80001, 80002, 2207042]);

export function metaProblem(error: any, status = 400): Error {
  const code = Number(error?.code) || 0;
  const subcode = Number(error?.error_subcode) || 0;
  const detail = String(error?.error_user_msg || error?.message || "").slice(0, 300);
  if (LIMIT.has(subcode) || (LIMIT.has(code) && subcode !== 2207027)) return new TryLater("Meta ki aaj ki limit poori ho gayi.", 3 * 60 * MINUTE);
  if (subcode === 2207027) return new TryLater("Video abhi taiyar ho raha hai.", MINUTE, false);
  if (error?.is_transient || code === 1 || code === 2 || status >= 500) return new TryLater("Meta abhi jawab nahi de raha.", 10 * MINUTE);
  const help = HELP[subcode] || HELP[code];
  return new PublishError(help ? (detail ? `${help} (Meta: ${detail})` : help) : detail || "Meta ne post reject kar di.");
}

type Request = typeof fetch;
type Save = () => Promise<void>;
export type Progress = "done" | "wait";

const graphBase = () => `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v26.0"}`;

function client(token: string, request: Request) {
  return async (path: string, body?: Record<string, unknown> | FormData): Promise<any> => {
    const form = body instanceof FormData;
    const response = await request(`${graphBase()}/${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, ...(body && !form ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: form ? body : JSON.stringify(body) } : {}),
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.error) throw metaProblem(data?.error, response.status);
    return data;
  };
}
type Graph = ReturnType<typeof client>;

const idOf = (data: any, key = "id") => {
  const id = String(data?.[key] || "");
  if (!/^[\d_]+$/.test(id)) throw new TryLater("Meta ne adhura jawab diya.", 10 * MINUTE);
  return id;
};

const UNSURE = "Internet beech me toot gaya, isliye pakka nahi pata ki post hui ya nahi. Page kholkar dekhein. Na dikhe tabhi dobara try karein.";

/** Marks the final call before sending it. Only a clear "no" from Meta clears the mark. */
async function sendOnce<T>(target: Target, save: Save, send: () => Promise<T>): Promise<T> {
  if (target.step.sent) {
    target.step.sent = false; // A manual retry after this message is the customer's own choice.
    throw new PublishError(UNSURE);
  }
  target.step.sent = true;
  await save();
  try {
    return await send();
  } catch (error) {
    if (error instanceof PublishError || error instanceof TryLater) {
      target.step.sent = false;
      await save();
      throw error;
    }
    target.step.sent = false;
    throw new PublishError(UNSURE);
  }
}

async function instagram(target: Target, accountId: string, body: PostBody, graph: Graph, save: Save): Promise<Progress> {
  const step = target.step;
  const single = (media: Media) => (media.type === "video" ? { video_url: media.url } : { image_url: media.url });
  const status = async (id: string) => String((await graph(`${id}?fields=status_code,status`)).status_code || "");
  if (!step.container) {
    const [first] = body.media;
    if (body.kind === "post" && body.media.length > 1) {
      step.children ||= [];
      for (let i = step.children.length; i < body.media.length; i++) {
        step.children.push(idOf(await graph(`${accountId}/media`, { ...single(body.media[i]), is_carousel_item: true })));
        await save();
      }
      const states = await Promise.all(step.children.map(status));
      if (states.includes("ERROR")) throw new PublishError("Instagram ne ek photo accept nahi ki. Dusri photo lagayein.");
      if (states.some((s) => s === "IN_PROGRESS")) return "wait";
      step.container = idOf(await graph(`${accountId}/media`, { media_type: "CAROUSEL", children: step.children.join(","), caption: body.caption }));
    } else {
      step.container = idOf(await graph(`${accountId}/media`, {
        ...single(first),
        ...(body.kind === "story" ? { media_type: "STORIES" } : { caption: body.caption }),
        ...(body.kind === "reel" ? { media_type: "REELS", share_to_feed: true, ...(body.cover ? { cover_url: body.cover.url } : {}) } : {}),
      }));
    }
    await save();
  }
  const state = await status(step.container);
  if (state === "IN_PROGRESS") return "wait";
  if (state === "ERROR") {
    delete step.container;
    delete step.children;
    throw new PublishError("Instagram ne file accept nahi ki. Video MP4 (H.264) ho aur photo JPG ho.");
  }
  if (state === "EXPIRED") {
    delete step.container;
    delete step.children;
    await save();
    return "wait";
  }
  // PUBLISHED here means an earlier call went through although its answer was lost.
  if (state !== "PUBLISHED") step.postId = idOf(await graph(`${accountId}/media_publish`, { creation_id: step.container }));
  if (step.postId && body.kind !== "story") target.link = await graph(`${step.postId}?fields=permalink`).then((d) => (/^https:\/\/www\.instagram\.com\//.test(d.permalink) ? d.permalink : null)).catch(() => null);
  return "done";
}

async function addVideoExtras(target: Target, videoId: string, body: PostBody, graph: Graph, request: Request) {
  // The video is already live, so a missing cover or caption file is a note, not a failure.
  if (body.cover && !target.step.coverDone) {
    target.step.coverDone = true;
    try {
      const form = new FormData();
      form.set("is_preferred", "true");
      form.set("source", await fetchFile(body.cover.url, request), "cover.jpg");
      await graph(`${videoId}/thumbnails`, form);
    } catch {
      target.notes.push("Facebook par cover nahi laga. Page se khud badal sakte hain.");
    }
  }
  if (body.srt && !target.step.srtDone) {
    target.step.srtDone = true;
    try {
      const form = new FormData();
      form.set("default_locale", body.srt.locale);
      form.set("captions_file", new Blob([body.srt.text], { type: "application/x-subrip" }), `captions.${body.srt.locale}.srt`);
      await graph(`${videoId}/captions`, form);
    } catch {
      target.notes.push("Facebook par SRT captions nahi lage.");
    }
  }
}

export async function fetchFile(url: string, request: Request): Promise<Blob> {
  const response = await request(url, { cache: "no-store" });
  if (!response.ok) throw new Error("file_missing");
  return response.blob();
}

async function facebook(target: Target, pageId: string, body: PostBody, token: string, graph: Graph, request: Request, save: Save): Promise<Progress> {
  const step = target.step;
  const pageLink = (id: string) => `https://www.facebook.com/${id}`;
  const photo = async (media: Media) => idOf(await graph(`${pageId}/photos`, { url: media.url, published: false }));

  if (body.kind === "post") {
    step.photos ||= [];
    for (let i = step.photos.length; i < body.media.length; i++) {
      step.photos.push(await photo(body.media[i]));
      await save();
    }
    const sent = await sendOnce(target, save, () => graph(`${pageId}/feed`, {
      message: body.caption,
      ...(step.photos.length ? { attached_media: step.photos.map((id: string) => ({ media_fbid: id })) } : {}),
    }));
    target.link = pageLink(idOf(sent));
    return "done";
  }

  const [media] = body.media;
  if (media.type === "image") {
    if (!step.photo) {
      step.photo = await photo(media);
      await save();
    }
    await sendOnce(target, save, () => graph(`${pageId}/photo_stories`, { photo_id: step.photo }));
    return "done";
  }

  const mode = body.kind === "story" ? "story" : facebookVideoMode(media);
  if (mode === "video") {
    if (!step.video) {
      const made = await sendOnce(target, save, () => graph(`${pageId}/videos`, { file_url: media.url, description: body.caption, ...(body.title ? { title: body.title } : {}) }));
      step.video = idOf(made);
      await save();
    }
  } else {
    const edge = mode === "story" ? "video_stories" : "video_reels";
    if (!step.video) {
      const start = await graph(`${pageId}/${edge}`, { upload_phase: "start" });
      const id = idOf(start, "video_id");
      const url = String(start.upload_url || "");
      if (new URL(url).hostname !== "rupload.facebook.com") throw new PublishError("Facebook ne upload link nahi diya.");
      step.uploadUrl = url;
      step.video = id;
      await save();
    }
    if (!step.uploaded) {
      const response = await request(step.uploadUrl, { method: "POST", headers: { Authorization: `OAuth ${token}`, file_url: media.url }, cache: "no-store" });
      const data: any = await response.json().catch(() => ({}));
      if (!response.ok || data.success !== true) {
        delete step.video;
        throw metaProblem(data.error || { message: data.debug_info?.message || "Facebook par video upload nahi hua." }, response.status);
      }
      step.uploaded = true;
      await save();
    }
    if (!step.finished) {
      const { status } = await graph(`${step.video}?fields=status`);
      if (status?.video_status === "error" || status?.uploading_phase?.status === "error") {
        for (const key of ["video", "uploadUrl", "uploaded"]) delete step[key];
        throw new PublishError("Facebook video nahi le paaya. MP4 (H.264) me export karke dobara try karein.");
      }
      if (status?.uploading_phase?.status && status.uploading_phase.status !== "complete") return "wait";
      await sendOnce(target, save, () => graph(`${pageId}/${edge}`, {
        upload_phase: "finish",
        video_id: step.video,
        ...(mode === "reel" ? { video_state: "PUBLISHED", description: body.caption, ...(body.title ? { title: body.title } : {}) } : {}),
      }));
      step.finished = true;
      await save();
    }
    if (mode === "story") return "done";
  }
  const video = await graph(`${step.video}?fields=status,permalink_url`);
  if (video.status?.video_status === "error") {
    step.sent = false;
    for (const key of ["video", "uploadUrl", "uploaded", "finished"]) delete step[key];
    throw new PublishError("Facebook video process nahi kar paaya. MP4 (H.264) me export karke dobara try karein.");
  }
  if (video.status?.video_status !== "ready") return "wait";
  await addVideoExtras(target, step.video, body, graph, request);
  target.link = video.permalink_url ? new URL(video.permalink_url, "https://www.facebook.com").toString() : pageLink(step.video);
  return "done";
}

/** Moves a Facebook or Instagram post as far as it can go right now. */
export function advanceMeta(target: Target, metaId: string, token: string, body: PostBody, save: Save, request: Request = fetch): Promise<Progress> {
  const graph = client(token, request);
  return target.platform === "instagram" ? instagram(target, metaId, body, graph, save) : facebook(target, metaId, body, token, graph, request, save);
}

/** Pages this token can post to, with their linked Instagram accounts. */
export async function readPages(token: string, request: Request = fetch) {
  const graph = client(token, request);
  const [pages, granted] = await Promise.all([
    graph("me/accounts?fields=id,name,access_token,instagram_business_account{id,username,name}&limit=100"),
    graph("me/permissions?limit=200").then((d) => new Set((d.data || []).filter((p: any) => p.status === "granted").map((p: any) => String(p.permission)))).catch(() => null),
  ]);
  const list = (pages.data || []).filter((p: any) => /^\d+$/.test(String(p?.id || "")) && typeof p.access_token === "string" && p.access_token);
  const needed = ["pages_manage_posts", "pages_read_engagement", ...(list.some((p: any) => p.instagram_business_account?.id) ? ["instagram_basic", "instagram_content_publish"] : [])];
  return { pages: list, missing: granted ? needed.filter((p) => !granted.has(p)) : [] };
}
