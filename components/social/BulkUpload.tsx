"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildCaption, looksLikeSrt, MAX_BULK, postProblems, timeProblem, type Platform } from "@/lib/social-post";
import { CSV_SAMPLE, matchFiles, matchTexts, planTimes, readBulkCsv, sortByName, splitLines } from "@/lib/social-bulk";
import { pickImage, pickVideo, type Picked } from "./files";
import { SrtLanguage } from "./NewPost";
import { newKey, SendError, sendPost } from "./send";
import { AccountPicker, api, chip, FileButton, ghostButton, hintClass, inputClass, postAccounts, primaryButton, Problem, Section, when, YoutubeSettings, type Account, type AccountsInfo, type YoutubeChoice } from "./shared";

type Row = {
  key: string;
  name: string;
  video: Picked;
  title: string;
  description: string;
  hashtags: string;
  cover: Picked | null;
  srt: { name: string; text: string } | null;
  state: "ready" | "sending" | "sent" | "failed";
  progress: number;
  error: string;
  /** Accounts that still need this video after a partly failed try. */
  left: Account[] | null;
};
type Field = "title" | "description" | "hashtags";
const FIELDS: [Field, string, string][] = [
  ["title", "Titles", "Pehle video ka title\nDusre video ka title"],
  ["description", "Descriptions", "Pehle video ka description\nDusre video ka description"],
  ["hashtags", "Hashtags", "ludhiana offer\nsale newstock"],
];
const today = () => { const d = new Date(Date.now() + 86_400_000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export default function BulkUpload({ to }: { to: Platform }) {
  const [info, setInfo] = useState<AccountsInfo | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [lines, setLines] = useState<Record<Field, string>>({ title: "", description: "", hashtags: "" });
  const [common, setCommon] = useState("");
  const [locale, setLocale] = useState("hi_IN");
  const [youtube, setYoutube] = useState<YoutubeChoice>({ visibility: "public", madeForKids: false });
  const [daily, setDaily] = useState(true);
  const [start, setStart] = useState("");
  const [times, setTimes] = useState(["18:00"]);
  const [reading, setReading] = useState(false);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const batch = useRef("");
  const stopped = useRef(false);

  useEffect(() => {
    batch.current = newKey();
    setStart(today());
    api<AccountsInfo>("accounts").then((d) => { setInfo(d); setIds(postAccounts(d).filter((a) => a.platform === to).slice(0, 1).map((a) => a.id)); }).catch((e) => setError(e.message));
  }, [to]);
  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    // A sleeping phone would stop the upload.
    const lock = (navigator as any).wakeLock?.request("screen").catch(() => null);
    return () => { window.removeEventListener("beforeunload", warn); void lock?.then((l: any) => l?.release()); };
  }, [running]);

  const accounts = info ? postAccounts(info).filter((a) => a.platform !== "twitter") : [];
  const chosen = accounts.filter((a) => ids.includes(a.id));
  const platforms = chosen.map((a) => a.platform);
  const plan = useMemo(() => (daily ? planTimes(rows.length, start, times, Date.now()) : []), [daily, rows.length, start, times]);
  const [frozen, setFrozen] = useState<(number | null)[] | null>(null);
  const timeOf = (i: number) => (frozen ? frozen[i] : daily ? plan[i] ?? NaN : null);
  const captionOf = (r: Row) => buildCaption(r.description || r.title, `${r.hashtags} ${common}`);
  const problemsOf = (r: Row, i: number) => {
    const list = postProblems({ kind: "reel", title: r.title, caption: captionOf(r), media: [r.video.info], hasCover: Boolean(r.cover), hasSrt: Boolean(r.srt) }, (r.left || chosen).map((a) => a.platform));
    const late = r.state === "ready" ? timeProblem(timeOf(i), Date.now()) : null;
    return { stops: [...list.filter((p) => p.must).map((p) => p.text), ...(late ? [late] : [])], notes: list.filter((p) => !p.must).map((p) => p.text) };
  };
  const checked = rows.map(problemsOf);
  const bad = checked.filter((c, i) => c.stops.length && rows[i].state !== "sent").length;
  const sent = rows.filter((r) => r.state === "sent").length;
  const open = rows.length - sent;
  const notes = [...new Set(checked.flatMap((c) => c.notes))];
  const started = frozen !== null;

  const edit = (key: string, change: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));

  async function load(work: () => Promise<void>) {
    setReading(true);
    setError("");
    try {
      await work();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setReading(false);
    }
  }
  const addVideos = (files: File[]) => load(async () => {
    const room = MAX_BULK - rows.length;
    const added: Row[] = [];
    for (const file of sortByName(files).slice(0, room)) {
      const i = rows.length + added.length;
      const at = (f: Field) => splitLines(lines[f])[i] || "";
      added.push({ key: newKey(), name: file.name, video: await pickVideo(file), title: at("title"), description: at("description"), hashtags: at("hashtags"), cover: null, srt: null, state: "ready", progress: 0, error: "", left: null });
    }
    setRows([...rows, ...added]);
    if (files.length > room) setError(`Ek baar me ${MAX_BULK} video tak. Baaki ${files.length - room} agli baar daalein.`);
  });
  const addCovers = (files: File[]) => load(async () => {
    const matched = matchFiles(rows, files);
    const covers = await Promise.all(matched.map((f) => (f ? pickImage(f, "full") : null)));
    setRows(rows.map((r, i) => ({ ...r, cover: covers[i] || r.cover })));
    if (!matched.some(Boolean)) setError("Cover kisi video se match nahi hua. Naam same rakhein (1.mp4 aur 1.jpg) ya har video ka ek cover daalein.");
  });
  const addSrt = (files: File[]) => load(async () => {
    const matched = matchFiles(rows, files);
    const texts = await Promise.all(matched.map(async (f) => (f ? { name: f.name, text: await f.text() } : null)));
    const wrong = texts.find((t) => t && !looksLikeSrt(t.text));
    if (wrong) throw new Error(`${wrong.name}: ye SRT file sahi nahi hai.`);
    setRows(rows.map((r, i) => ({ ...r, srt: texts[i] || r.srt })));
    if (!matched.some(Boolean)) setError("SRT kisi video se match nahi hui. Naam same rakhein (1.mp4 aur 1.srt) ya har video ki ek SRT daalein.");
  });
  const addCsv = (files: File[]) => load(async () => {
    const matched = matchTexts(rows, readBulkCsv(await files[0].text()));
    setRows(rows.map((r, i) => (matched[i] ? { ...r, title: matched[i]!.title, description: matched[i]!.description, hashtags: matched[i]!.hashtags } : r)));
    if (!matched.some(Boolean)) setError("CSV ki koi line kisi video se match nahi hui. \"file\" column me video ka naam likhein.");
  });
  function typeLines(field: Field, value: string) {
    setLines({ ...lines, [field]: value });
    const list = splitLines(value);
    setRows(rows.map((r, i) => ({ ...r, [field]: list[i] || "" })));
  }

  async function run() {
    const schedule = frozen || rows.map((_, i) => timeOf(i));
    setFrozen(schedule);
    setRunning(true);
    setError("");
    stopped.current = false;
    let done = 0;
    let failed = 0;
    // One video at a time, so a phone on mobile data is not overloaded.
    for (const [i, row] of rows.entries()) {
      if (row.state === "sent" || stopped.current) continue;
      setMessage(`Video ${i + 1} / ${rows.length} upload ho raha hai`);
      edit(row.key, { state: "sending", progress: 0, error: "" });
      // A video whose time passed while others were uploading goes out right away.
      const at = schedule[i];
      const publishAtMs = at !== null && at < Date.now() + 2 * 60_000 ? null : at;
      try {
        await sendPost({ key: row.key, kind: "reel", title: row.title.trim(), caption: captionOf(row), media: [row.video], cover: row.cover, srt: row.srt ? { text: row.srt.text, locale } : null, accounts: row.left || chosen, publishAtMs, youtube, batchId: batch.current }, (progress) => edit(row.key, { progress }));
        edit(row.key, { state: "sent", progress: 1 });
        done++;
      } catch (e: any) {
        failed++;
        edit(row.key, { state: "failed", error: e.message, ...(e instanceof SendError ? { left: e.left, key: newKey() } : {}) });
      }
    }
    setRunning(false);
    setMessage(`${done} video ${daily ? "schedule" : "upload"} ho gaye.${failed ? ` ${failed} me problem aayi.` : ""}`);
  }

  if (error && !info) return <div className="mx-auto max-w-2xl p-4"><Problem>{error}</Problem></div>;
  return (
    <div className="mx-auto w-full max-w-2xl space-y-8 px-4 pb-40 pt-4">
      <div>
        <Link href="/dashboard/social" className="inline-flex min-h-[44px] items-center font-semibold text-emerald-700 dark:text-emerald-300">← Social media manager</Link>
        <h1 className="mt-1 font-display text-2xl font-bold">Bulk upload</h1>
        <p className={`mt-1 ${hintClass}`}>Ek baar me {MAX_BULK} video tak. Sab files ek saath chunein, baaki kaam apne aap hota hai.</p>
      </div>

      <fieldset disabled={started} className="space-y-8 disabled:opacity-60">
        <Section title="1. Kahan daalna hai?" hint="Ek saath sab jagah bhi bhej sakte hain.">
          {info && !accounts.some((a) => a.platform === to) && <p className={hintClass}>{to === "youtube" ? "YouTube" : to === "instagram" ? "Instagram" : "Facebook"} abhi juda nahi hai. <Link href="/dashboard/social" className="font-semibold text-emerald-700 underline dark:text-emerald-300">Account jodein</Link></p>}
          <AccountPicker accounts={accounts} selected={ids} onChange={setIds} />
        </Section>
        <Section title="2. Videos" hint="Files ke naam 1.mp4, 2.mp4, 3.mp4 rakhein to order sahi rehta hai.">
          <FileButton label={reading ? "Files padh rahe hain…" : rows.length ? `Aur video jodein (${rows.length} / ${MAX_BULK})` : "Saare videos chunein"} accept="video/mp4,video/quicktime" multiple primary={!rows.length} disabled={reading || started || rows.length >= MAX_BULK} onFiles={(f) => void addVideos(f)} />
        </Section>
        {rows.length > 0 && (
          <>
            <Section title="3. Titles, descriptions aur hashtags" hint="Har line ek video ki hai: pehli line pehle video ki. Ya Excel / Google Sheet se CSV file daalein.">
              {FIELDS.map(([field, label, placeholder]) => (
                <label key={field} className="block text-sm font-medium">
                  <span className="flex justify-between gap-3"><span>{label}</span><span className="tabular-nums text-slate-500 dark:text-slate-400">{rows.filter((r) => r[field]).length} / {rows.length}</span></span>
                  <textarea className={`${inputClass} whitespace-pre`} wrap="off" rows={4} placeholder={placeholder} value={lines[field]} onChange={(e) => typeLines(field, e.target.value)} />
                </label>
              ))}
              <label className="block text-sm font-medium">Ye hashtags sab videos par<input className={inputClass} placeholder="lasmedia ludhiana" value={common} onChange={(e) => setCommon(e.target.value)} /></label>
              <div className="grid grid-cols-2 gap-3">
                <FileButton label="CSV file daalein" accept=".csv,text/csv" disabled={reading || started} onFiles={(f) => void addCsv(f)} />
                <a className={ghostButton} download="bulk-upload.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(CSV_SAMPLE)}`}>Sample CSV</a>
              </div>
            </Section>
            <Section title="4. Covers aur SRT captions" hint="Zaroori nahi. Naam video jaisa ho (1.jpg, 1.srt) to sahi video par lagte hain.">
              <div className="grid grid-cols-2 gap-3">
                <FileButton label={`Covers (${rows.filter((r) => r.cover).length})`} accept="image/*" multiple disabled={reading || started} onFiles={(f) => void addCovers(f)} />
                <FileButton label={`SRT files (${rows.filter((r) => r.srt).length})`} accept=".srt,application/x-subrip,text/plain" multiple disabled={reading || started} onFiles={(f) => void addSrt(f)} />
              </div>
              {rows.some((r) => r.srt) && <SrtLanguage value={locale} onChange={setLocale} />}
            </Section>
            {platforms.includes("youtube") && <YoutubeSettings value={youtube} onChange={setYoutube} scheduled={daily} />}
            <Section title="5. Kab daalna hai?">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" aria-pressed={daily} className={chip(daily)} onClick={() => setDaily(true)}>Roz thode-thode</button>
                <button type="button" aria-pressed={!daily} className={chip(!daily)} onClick={() => setDaily(false)}>Sab abhi</button>
              </div>
              {daily ? (
                <>
                  <label className="block text-sm font-medium">Pehla din<input type="date" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} /></label>
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Roz ke time (har time par ek video)</p>
                    {times.map((t, i) => (
                      <div key={i} className="flex gap-2">
                        <input type="time" aria-label={`Time ${i + 1}`} className={inputClass} value={t} onChange={(e) => setTimes(times.map((x, j) => (j === i ? e.target.value : x)))} />
                        {times.length > 1 && <button type="button" className="min-h-[44px] px-3 text-sm font-semibold text-red-600 dark:text-red-300" onClick={() => setTimes(times.filter((_, j) => j !== i))}>Hatayein</button>}
                      </div>
                    ))}
                    {times.length < 6 && <button type="button" className="min-h-[44px] text-sm font-semibold text-emerald-700 dark:text-emerald-300" onClick={() => setTimes([...times, ["11:00", "14:00", "20:00", "09:00", "16:00"][times.length - 1] || "12:00"])}>+ Ek aur time jodein</button>}
                  </div>
                  {plan.length === rows.length && plan.length > 0 && <p className={hintClass}>Pehla video {when(plan[0])}, aakhri {when(plan[plan.length - 1])}. Facebook aur Instagram par 30 minute tak der ho sakti hai.</p>}
                </>
              ) : <p className={hintClass}>Facebook ek din me 30 reels tak leta hai. Ek saath bahut saare video daalne se kam log dekhte hain, isliye roz thode-thode daalna behtar hai.</p>}
            </Section>
          </>
        )}
      </fieldset>

      {rows.length > 0 && (
        <Section title="6. Check karein" hint={started ? undefined : "Kisi video ko badalne ke liye us par dabayein."}>
          {notes.map((n) => <p key={n} className={hintClass}>{n}</p>)}
          <ol className="dash-card divide-y divide-slate-200 dark:divide-white/10">
            {rows.map((r, i) => {
              const at = timeOf(i);
              const { stops } = checked[i];
              return (
                <li key={r.video.preview}>
                  <details>
                    <summary className="flex min-h-[64px] cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                      <span className="w-6 shrink-0 text-right font-semibold tabular-nums text-slate-500 dark:text-slate-400">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{r.title || r.description || r.name}</span>
                        <span className="block truncate text-sm text-slate-600 dark:text-slate-400">{[at && Number.isFinite(at) ? when(at) : "", r.name, r.cover && "cover", r.srt && "SRT"].filter(Boolean).join(" · ")}</span>
                        {r.state === "sending" && <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><span className="block h-full rounded-full bg-emerald-500" style={{ width: `${r.progress * 100}%` }} /></span>}
                        {(r.error || (r.state !== "sent" && stops[0])) && <span className="mt-0.5 block text-sm text-red-700 dark:text-red-300">{r.error || stops[0]}</span>}
                      </span>
                      <span className={`shrink-0 text-sm font-semibold ${r.state === "sent" ? "text-emerald-700 dark:text-emerald-300" : r.state === "failed" || stops.length ? "text-red-700 dark:text-red-300" : "text-slate-500 dark:text-slate-400"}`}>{r.state === "sent" ? "✓ Ho gaya" : r.state === "sending" ? `${Math.round(r.progress * 100)}%` : r.state === "failed" ? "Nahi hua" : stops.length ? "Baaki" : "Taiyar"}</span>
                    </summary>
                    {r.state !== "sent" && !running && (
                      <div className="space-y-3 px-4 pb-4">
                        <video src={r.video.preview} controls playsInline preload="none" className="mx-auto max-h-72 rounded-xl" />
                        <label className="block text-sm font-medium">Title<input className={inputClass} value={r.title} onChange={(e) => edit(r.key, { title: e.target.value })} /></label>
                        <label className="block text-sm font-medium">Description<textarea rows={3} className={inputClass} value={r.description} onChange={(e) => edit(r.key, { description: e.target.value })} /></label>
                        <label className="block text-sm font-medium">Hashtags<input className={inputClass} value={r.hashtags} onChange={(e) => edit(r.key, { hashtags: e.target.value })} /></label>
                        {!started && <button type="button" className="min-h-[44px] text-sm font-semibold text-red-600 dark:text-red-300" onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>Is video ko hatayein</button>}
                      </div>
                    )}
                  </details>
                </li>
              );
            })}
          </ol>
        </Section>
      )}
      {error && <Problem>{error}</Problem>}
      {rows.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:left-[260px] dark:border-white/10 dark:bg-[#0d1424]">
          <div className="mx-auto max-w-2xl px-4 py-3">
            <p role="status" className="mb-2 text-sm text-slate-600 dark:text-slate-400">{running ? `${message}. Page khula rakhein.` : message || (bad ? `${bad} video me kuch baaki hai` : `${rows.length} video taiyar`)}</p>
            {running
              ? <button type="button" className={`${ghostButton} w-full`} onClick={() => { stopped.current = true; setMessage("Is video ke baad ruk jaayega"); }}>Rokein</button>
              : open > 0
                ? <button type="button" className={`${primaryButton} w-full`} disabled={reading || bad > 0 || !chosen.length} onClick={() => void run()}>{started ? `Baaki ${open} video dobara bhejein` : daily ? `${open} video schedule karein` : `${open} video abhi upload karein`}</button>
                : <Link href="/dashboard/social" className={`${primaryButton} w-full`}>Posts dekhein</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
