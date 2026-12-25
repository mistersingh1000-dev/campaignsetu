/** Rules for social posts. Shared by the browser and the server, so it must stay free of server imports. */

export type PostKind = "post" | "reel" | "story";
export type Platform = "facebook" | "instagram" | "youtube" | "twitter";

export type MediaInfo = { type: "image" | "video"; size: number; seconds?: number; width?: number; height?: number };
export type PostContent = {
  kind: PostKind;
  title: string;
  caption: string;
  media: MediaInfo[];
  hasCover: boolean;
  hasSrt: boolean;
};
export type PostProblem = { text: string; must: boolean };

export const PLATFORM_NAME: Record<Platform, string> = { facebook: "Facebook", instagram: "Instagram", youtube: "YouTube", twitter: "X" };
export const KIND_NAME: Record<PostKind, string> = { post: "Post", reel: "Reel / video", story: "Story" };

export const MAX_BULK = 30;
export const MAX_PHOTOS = 10;
export const MAX_DAYS_AHEAD = 60;
export const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_SRT_BYTES = 200 * 1024;
export const TITLE_MAX = 100;
export const IG_CAPTION_MAX = 2200;
export const YT_DESCRIPTION_BYTES = 5000;

const DAY = 86_400_000;
const bytes = (text: string) => new TextEncoder().encode(text).length;
export const hashtagsIn = (text: string) => text.match(/#[\p{L}\p{N}\p{M}_]+/gu)?.length || 0;

/** Facebook only takes tall videos of 3 to 90 seconds as reels. Everything else goes up as a normal video. */
export function facebookVideoMode(video: Pick<MediaInfo, "seconds" | "width" | "height">): "reel" | "video" {
  const { seconds = 0, width = 0, height = 0 } = video;
  const tall = width >= 540 && height >= 960 && Math.abs(width / height - 9 / 16) < 0.03;
  return tall && seconds >= 3 && seconds <= 90 ? "reel" : "video";
}

export function postProblems(content: PostContent, platforms: Platform[]): PostProblem[] {
  const { kind, media, caption, title } = content;
  const problems: PostProblem[] = [];
  const stop = (text: string) => problems.push({ text, must: true });
  const note = (text: string) => problems.push({ text, must: false });
  const to = (platform: Platform) => platforms.includes(platform);
  const video = media.find((m) => m.type === "video");
  const seconds = video?.seconds;

  if (!platforms.length) stop("Kahan post karna hai, wo chunein.");
  if (kind === "post") {
    if (video) stop("Video ke liye \"Reel / video\" chunein.");
    if (media.length > MAX_PHOTOS) stop(`Ek post me ${MAX_PHOTOS} photo tak lag sakti hain.`);
    if (!media.length && !caption.trim()) stop("Photo lagayein ya kuch likhein.");
    if (!media.length && to("instagram")) stop("Instagram par sirf text nahi jaata. Ek photo lagayein.");
    if (to("youtube")) stop("YouTube par sirf video jaata hai.");
  } else if (kind === "reel") {
    if (media.length !== 1 || !video) stop("Ek video chunein.");
    if (to("twitter")) stop("X par yahan se sirf text post jaati hai.");
  } else {
    if (media.length !== 1) stop("Story ke liye ek photo ya video chunein.");
    if (to("youtube") || to("twitter")) stop("Story sirf Facebook aur Instagram par jaati hai.");
    if (seconds && seconds > 60.5) stop("Story ka video 60 second tak ka hona chahiye.");
    if (caption.trim()) note("Story par caption nahi dikhta.");
  }
  if (video) {
    if (seconds && seconds < 3) stop("Video kam se kam 3 second ka hona chahiye.");
    if (to("instagram") && kind === "reel" && seconds && seconds > 900) stop("Instagram reel 15 minute tak ki hoti hai.");
    if (to("instagram") && (video.width || 0) > 1920) stop("Instagram 1920 pixel se chauda video nahi leta. Video 1080p me export karein.");
    if (to("facebook") && kind === "reel" && facebookVideoMode(video) === "video") note("Facebook par ye reel nahi, normal video banega. Reel ke liye khada (9:16) aur 90 second tak ka video chahiye.");
  }
  for (const item of media) {
    if (item.type === "video" && item.size > MAX_VIDEO_BYTES && platforms.some((p) => p !== "youtube")) stop("Video 200 MB se chhota hona chahiye.");
    if (item.type === "image" && item.size > MAX_IMAGE_BYTES) stop("Photo 8 MB se chhoti honi chahiye.");
  }
  if (to("instagram") && kind !== "story") {
    if (caption.length > IG_CAPTION_MAX) stop(`Instagram caption ${IG_CAPTION_MAX} letters tak ka hota hai.`);
    if (hashtagsIn(caption) > 30) stop("Instagram par 30 hashtag tak lagte hain.");
    if (content.hasSrt) note("Instagram SRT file nahi leta. Wahan video me hi likhe hue captions dikhte hain.");
  }
  if (to("youtube") && kind === "reel") {
    if (!title.trim()) stop("YouTube ke liye title likhein.");
    if (title.length > TITLE_MAX) stop(`YouTube title ${TITLE_MAX} letters tak ka hota hai.`);
    if (/[<>]/.test(title + caption)) stop("YouTube title aur description me < ya > nahi chalta.");
    if (bytes(caption) > YT_DESCRIPTION_BYTES) stop("YouTube description bahut lamba hai.");
  }
  return problems;
}

export function timeProblem(publishAtMs: number | null, now: number): string | null {
  if (publishAtMs === null) return null;
  if (!Number.isFinite(publishAtMs)) return "Date aur time chunein.";
  if (publishAtMs < now + 60_000) return "Aage ka time chunein.";
  if (publishAtMs > now + MAX_DAYS_AHEAD * DAY) return `${MAX_DAYS_AHEAD} din tak aage ka time chun sakte hain.`;
  return null;
}

/** Description and hashtags become one caption. Hashtags may be typed with or without the # sign. */
export function buildCaption(description: string, hashtags: string): string {
  const tags = hashtags.split(/[\s,]+/).map((t) => t.replace(/^#+/, "")).filter(Boolean).map((t) => `#${t}`);
  return [description.trim(), [...new Set(tags)].join(" ")].filter(Boolean).join("\n\n");
}

/** SRT needs a cue number, then "00:00:01,000 --> 00:00:02,000". */
export const looksLikeSrt = (text: string) => /^\uFEFF?\s*\d+\s*\r?\n\d{1,2}:\d{2}:\d{2},\d{3}\s*-->\s*\d{1,2}:\d{2}:\d{2},\d{3}/.test(text);
