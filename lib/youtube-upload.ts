import { fetchFile, PublishError, TryLater, type PostBody, type Progress, type Target } from "./social-publisher";

/**
 * The browser sends the video straight to YouTube, and YouTube itself holds a
 * scheduled video until its time. The server only opens the upload and then
 * adds the cover and the SRT captions.
 */

const HOUR = 3_600_000;
const API = "https://www.googleapis.com";
export type YoutubeOptions = { visibility: "public" | "unlisted" | "private"; madeForKids: boolean };

export function youtubeProblem(data: any, status: number): Error {
  const reason = String(data?.error?.errors?.[0]?.reason || data?.error?.status || "");
  const detail = String(data?.error?.message || "").replace(/<[^>]*>/g, "").slice(0, 300);
  if (/quotaExceeded|rateLimitExceeded|RESOURCE_EXHAUSTED/i.test(reason)) return new TryLater("YouTube ki aaj ki limit poori ho gayi.", 6 * HOUR, false);
  if (reason === "uploadLimitExceeded") return new PublishError("Is YouTube channel ki aaj ki upload limit poori ho gayi. Kal dobara try karein.");
  if (reason === "youtubeSignupRequired") return new PublishError("Is Google account par YouTube channel nahi hai. Pehle channel banayein.");
  if (status === 401) return new PublishError("YouTube se dobara sign in karein.");
  if (status >= 500) return new TryLater("YouTube abhi jawab nahi de raha.", 10 * 60_000);
  return new PublishError(detail ? `YouTube: ${detail}` : "YouTube ne request reject kar di.");
}

export async function openYoutubeUpload(
  token: string,
  input: { title: string; description: string; publishAtMs: number | null; size: number; contentType: string; origin: string } & YoutubeOptions,
  request: typeof fetch = fetch
): Promise<string> {
  const response = await request(`${API}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Length": String(input.size),
      "X-Upload-Content-Type": input.contentType,
      // Lets the customer's browser, and only our site, send the file to this link.
      Origin: input.origin,
    },
    body: JSON.stringify({
      snippet: { title: input.title, description: input.description },
      status: {
        // YouTube publishes at publishAt only when the video is private until then.
        ...(input.publishAtMs ? { privacyStatus: "private", publishAt: new Date(input.publishAtMs).toISOString() } : { privacyStatus: input.visibility }),
        selfDeclaredMadeForKids: input.madeForKids,
      },
    }),
    cache: "no-store",
  });
  if (!response.ok) throw youtubeProblem(await response.json().catch(() => ({})), response.status);
  const link = response.headers.get("location") || "";
  if (!link.startsWith(`${API}/upload/`)) throw new PublishError("YouTube ne upload link nahi diya.");
  return link;
}

async function send(url: string, token: string, contentType: string, body: BodyInit, request: typeof fetch) {
  const response = await request(url, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": contentType }, body, cache: "no-store" });
  if (!response.ok) throw youtubeProblem(await response.json().catch(() => ({})), response.status);
}

/** The video is already on YouTube. A cover or SRT that keeps failing becomes a note. */
export async function finishYoutube(target: Target, token: string, body: PostBody, save: () => Promise<void>, request: typeof fetch = fetch): Promise<Progress> {
  const step = target.step;
  const attempt = async (key: string, note: string, work: () => Promise<void>) => {
    if (step[`${key}Done`]) return;
    try {
      await work();
      step[`${key}Done`] = true;
    } catch (error) {
      if (error instanceof TryLater) throw error;
      step[`${key}Tries`] = (step[`${key}Tries`] || 0) + 1;
      // Covers for Shorts are only accepted after YouTube has processed the video.
      if (step[`${key}Tries`] < 4) throw new TryLater("YouTube video taiyar kar raha hai.", 15 * 60_000, false);
      step[`${key}Done`] = true;
      target.notes.push(note + (error instanceof PublishError ? ` (${error.message})` : ""));
    }
    await save();
  };
  if (body.srt) {
    await attempt("srt", "YouTube par SRT captions nahi lage.", () => {
      const boundary = `las${Date.now().toString(36)}boundary`;
      const about = JSON.stringify({ snippet: { videoId: step.videoId, language: body.srt!.locale.slice(0, 2), name: "" } });
      return send(`${API}/upload/youtube/v3/captions?uploadType=multipart&part=snippet`, token, `multipart/related; boundary=${boundary}`,
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${about}\r\n--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n${body.srt!.text}\r\n--${boundary}--\r\n`, request);
    });
  }
  if (body.cover) {
    await attempt("cover", "YouTube par cover nahi laga. Channel ka phone number verify hona chahiye.", async () =>
      send(`${API}/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(step.videoId)}`, token, "image/jpeg", await fetchFile(body.cover!.url, request), request));
  }
  return "done";
}
