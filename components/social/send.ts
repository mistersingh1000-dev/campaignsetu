import { put } from "@vercel/blob/client";
import type { PostKind } from "@/lib/social-post";
import type { Picked } from "./files";
import { api, type Account, type Post, type YoutubeChoice } from "./shared";

/** What went wrong, and which accounts still need this post. The others already have it. */
export class SendError extends Error {
  constructor(message: string, public left: Account[]) {
    super(message);
  }
}

export type Outgoing = {
  /** The same key is never posted twice, even if the answer of the first try was lost. */
  key: string;
  kind: PostKind;
  title: string;
  caption: string;
  media: Picked[];
  cover: Picked | null;
  srt: { text: string; locale: string } | null;
  accounts: Account[];
  publishAtMs: number | null;
  youtube: YoutubeChoice;
  batchId?: string;
};

const MULTIPART_FROM = 60 * 1024 * 1024;

export const newKey = () => [...crypto.getRandomValues(new Uint8Array(24))].map((n) => (n % 36).toString(36)).join("");
const isMov = (file: File) => file.type === "video/quicktime" || /\.mov$/i.test(file.name);

async function store(item: Picked, copies: number, onProgress: (part: number) => void): Promise<string> {
  const id = newKey();
  const video = item.info.type === "video";
  const pathname = `social/${id}.${video ? (isMov(item.file) ? "mov" : "mp4") : "jpg"}`;
  const { token } = await api<{ token: string }>("media", "POST", { pathname, size: item.file.size, copies });
  await put(pathname, item.file, {
    access: "public",
    token,
    contentType: video ? (isMov(item.file) ? "video/quicktime" : "video/mp4") : "image/jpeg",
    multipart: item.file.size > MULTIPART_FROM,
    onUploadProgress: (p) => onProgress(p.percentage / 100),
  }).catch(() => { throw new Error("Upload beech me ruk gaya. Internet check karke dobara try karein."); });
  return id;
}

/** Sends the file from this phone straight to YouTube and returns the new video's id. */
function sendToYoutube(url: string, file: File, onProgress: (part: number) => void): Promise<string | null> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", isMov(file) ? "video/quicktime" : "video/mp4");
    request.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    request.onload = () => {
      try {
        resolve(request.status < 300 ? String(JSON.parse(request.responseText).id || "") || null : null);
      } catch {
        resolve(null);
      }
    };
    request.onerror = request.onabort = () => resolve(null);
    request.send(file);
  });
}

/** Uploads the files, saves the post and, for YouTube, sends the video. Progress runs from 0 to 1. */
export async function sendPost(item: Outgoing, onProgress: (part: number) => void): Promise<void> {
  const youtube = item.accounts.some((a) => a.platform === "youtube");
  const copies = item.accounts.filter((a) => a.platform !== "youtube" && a.platform !== "twitter").length;
  const files = [...(copies ? item.media : []), ...(item.cover ? [item.cover] : [])];
  const total = files.reduce((n, f) => n + f.file.size, 0) + (youtube ? item.media[0].file.size : 0) || 1;
  let before = 0;
  const onlyYoutube = item.accounts.filter((a) => a.platform === "youtube");
  const step = (size: number) => (part: number) => onProgress(Math.min(1, (before + size * part) / total));
  const save = async (file: Picked, times: number) => {
    const id = await store(file, times, step(file.file.size));
    before += file.file.size;
    return id;
  };
  const media = [];
  for (const m of item.media) media.push({ ...m.info, contentType: isMov(m.file) ? "video/quicktime" : m.file.type, uploadId: copies ? await save(m, copies) : null });
  const coverId = item.cover ? await save(item.cover, item.accounts.length) : null;
  const { post, youtubeUpload } = await api<{ post: Post; youtubeUpload: { url: string } | null }>("posts", "POST", {
    key: item.key,
    kind: item.kind, title: item.title, caption: item.caption, media, coverId, srt: item.srt, publishAtMs: item.publishAtMs, youtube: item.youtube, batchId: item.batchId, accountIds: item.accounts.map((a) => a.id),
  });
  const target = post.targets.find((t) => t.platform === "youtube");
  if (youtubeUpload) {
    const videoId = await sendToYoutube(youtubeUpload.url, item.media[0].file, step(item.media[0].file.size));
    await api(`posts/${post.id}`, "PATCH", { action: "youtube", videoId });
    if (!videoId) throw new SendError("YouTube par video upload nahi hua. Internet check karke dobara try karein.", onlyYoutube);
  } else if (target && (target.state === "failed" || target.state === "uploading")) {
    throw new SendError(target.error || "YouTube par video upload nahi hua.", onlyYoutube);
  }
  onProgress(1);
}
