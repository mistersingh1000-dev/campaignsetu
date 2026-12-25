"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { buildCaption, looksLikeSrt, MAX_PHOTOS, postProblems, timeProblem, type PostKind } from "@/lib/social-post";
import { isVideo, pickImage, pickVideo, type Picked } from "./files";
import { newKey, SendError, sendPost } from "./send";
import { AccountPicker, api, chip, FileButton, hintClass, inputClass, postAccounts, primaryButton, Problem, Section, YoutubeSettings, type AccountsInfo, type YoutubeChoice } from "./shared";

const KINDS: [PostKind, string][] = [["post", "Photo / text post"], ["reel", "Reel / video"], ["story", "Story"]];
const LANGUAGES = [["hi_IN", "Hindi"], ["pa_IN", "Punjabi"], ["en_US", "English"]] as const;

export function SrtLanguage({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-sm font-medium">Captions ki bhasha
      <select className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base dark:border-white/20 dark:bg-[#0d1424]" value={value} onChange={(e) => onChange(e.target.value)}>
        {LANGUAGES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
}

export default function NewPost() {
  const router = useRouter();
  const [info, setInfo] = useState<AccountsInfo | null>(null);
  const [kind, setKind] = useState<PostKind>("post");
  const [ids, setIds] = useState<string[]>([]);
  const [media, setMedia] = useState<Picked[]>([]);
  const [cover, setCover] = useState<Picked | null>(null);
  const [srt, setSrt] = useState<{ name: string; text: string } | null>(null);
  const [locale, setLocale] = useState("hi_IN");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [tags, setTags] = useState("");
  const [later, setLater] = useState(false);
  const [time, setTime] = useState("");
  const [youtube, setYoutube] = useState<YoutubeChoice>({ visibility: "public", madeForKids: false });
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const key = useRef("");

  useEffect(() => {
    key.current = newKey();
    api<AccountsInfo>("accounts").then((d) => { setInfo(d); setIds(postAccounts(d).filter((a) => a.platform === "facebook" || a.platform === "instagram").slice(0, 2).map((a) => a.id)); }).catch((e) => setError(e.message));
  }, []);

  const fits = (platform: string) => (kind === "post" ? platform !== "youtube" : kind === "reel" ? platform !== "twitter" : platform === "facebook" || platform === "instagram");
  const accounts = info ? postAccounts(info).filter((a) => fits(a.platform)) : [];
  const chosen = accounts.filter((a) => ids.includes(a.id));
  const platforms = chosen.map((a) => a.platform);
  const caption = kind === "story" ? "" : buildCaption(text, tags);
  const publishAtMs = later ? (time ? new Date(time).getTime() : NaN) : null;
  const problems = postProblems({ kind, title, caption, media: media.map((m) => m.info), hasCover: Boolean(cover), hasSrt: Boolean(srt) }, platforms);
  const late = timeProblem(publishAtMs, Date.now());
  const stops = [...problems.filter((p) => p.must).map((p) => p.text), ...(late ? [late] : [])];
  const sending = progress !== null;

  async function choose(files: File[], work: (file: File) => Promise<Picked>, done: (picked: Picked[]) => void) {
    setError("");
    try {
      done(await Promise.all(files.map(work)));
    } catch (e: any) {
      setError(e.message);
    }
  }
  async function submit() {
    setError("");
    setProgress(0);
    try {
      await sendPost({ key: key.current, kind, title: title.trim(), caption, media, cover: kind === "reel" ? cover : null, srt: kind === "reel" && srt ? { text: srt.text, locale } : null, accounts: chosen, publishAtMs, youtube }, setProgress);
      router.push("/dashboard/social");
    } catch (e: any) {
      if (e instanceof SendError) {
        // The other accounts already have this post, so only the rest stays selected.
        setIds(e.left.map((a) => a.id));
        key.current = newKey();
      }
      setError(e.message);
      setProgress(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-8 px-4 pb-36 pt-4">
      <div>
        <Link href="/dashboard/social" className="inline-flex min-h-[44px] items-center font-semibold text-emerald-700 dark:text-emerald-300">← Social media manager</Link>
        <h1 className="mt-1 font-display text-2xl font-bold">Nayi post</h1>
      </div>
      <Section title="Kya daalna hai?">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">{KINDS.map(([id, label]) => <button key={id} type="button" aria-pressed={kind === id} disabled={sending} className={chip(kind === id)} onClick={() => { setKind(id); setMedia([]); setCover(null); setSrt(null); }}>{label}</button>)}</div>
      </Section>
      <Section title="Kahan daalna hai?" hint="Ek ya zyada chunein.">
        {info && !accounts.length && <p className={hintClass}>Is tarah ki post ke liye koi account juda nahi hai. <Link href="/dashboard/social" className="font-semibold text-emerald-700 underline dark:text-emerald-300">Account jodein</Link></p>}
        <AccountPicker accounts={accounts} selected={ids} onChange={setIds} />
      </Section>
      <Section title={kind === "post" ? "Photo" : kind === "reel" ? "Video" : "Photo ya video"} hint={kind === "post" ? `${MAX_PHOTOS} photo tak. Zyada photo hon to Instagram sabko pehli photo ke shape me kaatta hai.` : "Khada (9:16) video sabse achha dikhta hai."}>
        {media.length > 0 && (
          <ul className={`grid gap-2 ${media.length > 1 ? "grid-cols-3" : "mx-auto max-w-[240px] grid-cols-1"}`}>
            {media.map((m, i) => (
              <li key={m.preview} className="relative overflow-hidden rounded-xl bg-slate-100 dark:bg-white/5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {m.info.type === "video" ? <video src={m.preview} controls playsInline className="block max-h-[420px] w-full" /> : <img src={m.preview} alt={`Photo ${i + 1}`} className="block w-full" />}
                <button type="button" aria-label={`${m.file.name} hatayein`} disabled={sending} onClick={() => setMedia(media.filter((x) => x !== m))} className="absolute right-1 top-1 grid h-11 w-11 place-items-center rounded-full bg-black/60 text-lg text-white">×</button>
              </li>
            ))}
          </ul>
        )}
        <FileButton
          label={kind === "post" ? (media.length ? "Aur photo jodein" : "Photo chunein") : media.length ? "Dusri file chunein" : kind === "reel" ? "Video chunein" : "Photo ya video chunein"}
          accept={kind === "post" ? "image/*" : kind === "reel" ? "video/mp4,video/quicktime" : "image/*,video/mp4,video/quicktime"}
          multiple={kind === "post"} disabled={sending} primary={!media.length}
          onFiles={(files) => void choose(kind === "post" ? files.slice(0, MAX_PHOTOS - media.length) : files.slice(0, 1), (f) => (isVideo(f) && kind !== "post" ? pickVideo(f) : pickImage(f, kind === "post" ? "feed" : "full")), (p) => setMedia(kind === "post" ? [...media, ...p] : p))}
        />
      </Section>
      {kind !== "story" && (
        <Section title="Kya likhna hai?">
          {kind === "reel" && <label className="block text-sm font-medium">Title {platforms.includes("youtube") ? "" : "(zaroori nahi)"}<input className={inputClass} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} /></label>}
          <label className="block text-sm font-medium">{kind === "reel" ? "Description / caption" : "Caption"}<textarea className={inputClass} rows={4} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <label className="block text-sm font-medium">Hashtags<input className={inputClass} placeholder="ludhiana offer sale" value={tags} onChange={(e) => setTags(e.target.value)} /></label>
        </Section>
      )}
      {kind === "reel" && (
        <Section title="Cover aur SRT captions" hint="Dono zaroori nahi hain.">
          <div className="grid grid-cols-2 gap-3">
            <FileButton label={cover ? "Cover badlein" : "Cover photo"} accept="image/*" disabled={sending} onFiles={(f) => void choose(f.slice(0, 1), (x) => pickImage(x, "full"), ([p]) => setCover(p))} />
            <FileButton label={srt ? "SRT badlein" : "SRT file"} accept=".srt,application/x-subrip,text/plain" disabled={sending} onFiles={async ([f]) => { const content = await f.text(); if (looksLikeSrt(content)) { setSrt({ name: f.name, text: content }); setError(""); } else setError("Ye SRT file sahi nahi hai."); }} />
          </div>
          {(cover || srt) && <p className={hintClass}>{[cover && `Cover: ${cover.file.name}`, srt && `SRT: ${srt.name}`].filter(Boolean).join(" · ")} <button type="button" className="font-semibold text-red-600 dark:text-red-300" onClick={() => { setCover(null); setSrt(null); }}>Hatayein</button></p>}
          {srt && <SrtLanguage value={locale} onChange={setLocale} />}
        </Section>
      )}
      {platforms.includes("youtube") && <YoutubeSettings value={youtube} onChange={setYoutube} scheduled={later} />}
      <Section title="Kab daalna hai?">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={!later} className={chip(!later)} onClick={() => setLater(false)}>Abhi</button>
          <button type="button" aria-pressed={later} className={chip(later)} onClick={() => setLater(true)}>Schedule karein</button>
        </div>
        {later && <label className="block text-sm font-medium">Date aur time<input type="datetime-local" className={inputClass} value={time} onChange={(e) => setTime(e.target.value)} /><span className={`mt-1 block ${hintClass}`}>Facebook aur Instagram par post chune hue time se 30 minute baad tak jaa sakti hai.</span></label>}
      </Section>
      {problems.filter((p) => !p.must).map((p) => <p key={p.text} className={hintClass}>{p.text}</p>)}
      {error && <Problem>{error}</Problem>}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:left-[260px] dark:border-white/10 dark:bg-[#0d1424]">
        <div className="mx-auto max-w-2xl px-4 py-3">
          {stops.length > 0 && !sending && <p className="mb-2 text-sm text-slate-600 dark:text-slate-400">{stops[0]}</p>}
          <button type="button" className={`${primaryButton} w-full`} disabled={sending || stops.length > 0} onClick={() => void submit()}>{sending ? `Upload ho raha hai… ${Math.round(progress! * 100)}%` : later ? "Schedule karein" : "Abhi post karein"}</button>
          {sending && <p className="mt-2 text-center text-sm text-slate-600 dark:text-slate-400">Upload poora hone tak ye page khula rakhein.</p>}
        </div>
      </div>
    </div>
  );
}
