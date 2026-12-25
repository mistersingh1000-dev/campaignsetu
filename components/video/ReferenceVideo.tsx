"use client";

import { useState } from "react";
import AiConnect from "@/components/maker/AiConnect";
import { ghostButton, hintClass, inputClass, makerApi, primaryButton, Problem } from "@/components/maker/shared";
import type { AiProvider } from "@/lib/maker/ai-providers";
import type { Brief } from "@/lib/maker/brief";

const FRAMES = 8;
const LONGEST = 768;
const BAD_VIDEO = "Ye video is phone par nahi khuli. MP4 video chunein.";

/** Waits for one event of the video, or gives up when the phone cannot play it. */
const once = (video: HTMLVideoElement, event: string) => new Promise<void>((resolve, reject) => {
  const done = (work: () => void) => () => { clearTimeout(timer); video.removeEventListener(event, ok); video.removeEventListener("error", bad); work(); };
  const ok = done(resolve);
  const bad = done(() => reject(new Error(BAD_VIDEO)));
  const timer = setTimeout(bad, 20_000);
  video.addEventListener(event, ok);
  video.addEventListener("error", bad);
});

/** Cuts a few evenly spaced pictures out of the video, on the phone itself. */
async function cutFrames(file: File) {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const loaded = once(video, "loadeddata");
    video.src = url;
    video.load();
    await loaded;
    const { videoWidth: width, videoHeight: height, duration } = video;
    const draw = document.createElement("canvas").getContext("2d");
    if (!width || !height || !draw) throw new Error(BAD_VIDEO);
    const scale = Math.min(1, LONGEST / Math.max(width, height));
    draw.canvas.width = Math.round(width * scale);
    draw.canvas.height = Math.round(height * scale);
    const seconds = Number.isFinite(duration) ? duration : 0;
    const frames: string[] = [];
    for (let i = 0; i < (seconds ? FRAMES : 1); i++) {
      if (seconds) {
        const moved = once(video, "seeked");
        video.currentTime = (seconds * (i + 0.5)) / FRAMES;
        await moved;
      }
      draw.drawImage(video, 0, 0, draw.canvas.width, draw.canvas.height);
      frames.push(draw.canvas.toDataURL("image/jpeg", 0.7).split(",")[1]);
    }
    return { frames, seconds, tall: height > width };
  } finally {
    video.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}

/** The customer shows a video they like, and their AI answers the questions from it. */
export default function ReferenceVideo({ edit, open: startOpen = false }: { edit: (change: Brief) => void; open?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [provider, setProvider] = useState<AiProvider | null>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [about, setAbout] = useState("");
  const [error, setError] = useState("");

  async function study(input: () => Promise<object>) {
    setBusy(true);
    setError("");
    setAbout("");
    try {
      const found = await makerApi<{ brief: Brief; about: string }>("video-reference", "POST", { provider, ...(await input()) });
      edit(found.brief);
      setAbout(found.about || "Video samajh li.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return <button type="button" className={`${ghostButton} mt-5 w-full`} onClick={() => setOpen(true)}>Type pata nahi? Reference video dikhayein</button>;
  return (
    <section className="dash-card mt-5 space-y-4 p-4">
      <div>
        <h2 className="font-semibold">Reference video dikhayein</h2>
        <p className={`mt-1 ${hintClass}`}>Jaisi video chahiye, waisi koi video lagayein. Aapka AI use dekh kar type aur style khud bhar dega.</p>
      </div>
      <AiConnect onChange={setProvider} />
      {provider && (
        <>
          <label className={`${primaryButton} flex w-full cursor-pointer items-center justify-center focus-within:ring-2 focus-within:ring-emerald-500 ${busy ? "pointer-events-none opacity-50" : ""}`}>
            {busy ? "AI video dekh raha hai…" : "Phone se video chunein"}
            <input type="file" accept="video/*" className="sr-only" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void study(() => cutFrames(file)); }} />
          </label>
          <p className={hintClass}>Video se sirf {FRAMES} photo aapke AI ko jaati hain. Poori video upload nahi hoti, aur hum use save nahi karte.</p>
          {provider === "gemini" && (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void study(async () => ({ url: link })); }}>
              <label className="block text-sm font-medium">Ya YouTube ka link
                <input type="url" className={inputClass} placeholder="https://youtube.com/shorts/…" value={link} onChange={(e) => setLink(e.target.value)} />
              </label>
              <button className={`${ghostButton} w-full`} disabled={busy || !link.trim()}>Link wali video dikhayein</button>
              <p className={hintClass}>Video public aur chhoti honi chahiye.</p>
            </form>
          )}
        </>
      )}
      <div role="status">{about && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">{about} Upar type chun diya hai. Galat ho to badal dein, phir Aage dabayein.</p>}</div>
      {error && <Problem>{error}</Problem>}
    </section>
  );
}
