"use client";

import { useState } from "react";
import { KIND_NAME, PLATFORM_NAME } from "@/lib/social-post";
import { api, hintClass, PlatformMark, Problem, when, type Post, type PostTarget } from "./shared";

const STATUS: Record<Post["status"], [string, string]> = {
  scheduled: ["Schedule hai", "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"],
  publishing: ["Post ho rahi hai", "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"],
  published: ["Post ho gayi", "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"],
  partial: ["Adhoori", "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300"],
  failed: ["Nahi hui", "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300"],
};
const state = (t: PostTarget, post: Post) =>
  t.state === "done" ? (t.platform === "youtube" && post.status === "scheduled" ? "YouTube par schedule hai" : "ho gayi")
    : t.state === "failed" ? "nahi hui"
      : t.state === "uploading" ? "upload chal raha hai"
        : t.error ? "ruki hai, apne aap dobara try hogi"
          : post.status === "scheduled" ? "time ka intezaar" : "ja rahi hai";

function PostCard({ post, onChange }: { post: Post; onChange: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [label, tone] = STATUS[post.status];
  const youtube = post.targets.some((t) => t.platform === "youtube" && t.state === "done");
  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await work();
      await onChange();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }
  const textButton = "min-h-[44px] pr-4 text-sm font-semibold disabled:opacity-50";
  return (
    <li className="dash-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="line-clamp-2 break-words font-semibold">{post.title || post.caption || KIND_NAME[post.kind]}</p>
          <p className={hintClass}>{KIND_NAME[post.kind]} · {when(post.publishAtMs ?? post.createdAtMs)}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{label}</span>
      </div>
      <ul className="mt-3 space-y-2">
        {post.targets.map((t) => (
          <li key={t.key} className="text-sm">
            <span className="flex items-center gap-2">
              <PlatformMark platform={t.platform} />
              <span className="min-w-0 flex-1 truncate">{t.name}: {state(t, post)}</span>
              {t.link && t.state === "done" && <a href={t.link} target="_blank" rel="noopener noreferrer" aria-label={`${PLATFORM_NAME[t.platform]} par dekhein`} className="shrink-0 font-semibold text-emerald-700 underline dark:text-emerald-300">Dekhein</a>}
            </span>
            {t.error && <p className="mt-1 break-words text-red-700 dark:text-red-300">{t.error}</p>}
            {t.notes.map((n) => <p key={n} className="mt-1 break-words text-slate-600 dark:text-slate-400">{n}</p>)}
          </li>
        ))}
      </ul>
      {error && <div className="mt-3"><Problem>{error}</Problem></div>}
      {asking ? (
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-white/5">
          <p>{post.status === "scheduled" ? "Ye post cancel karein?" : "Ye post list se hatayein? Facebook, Instagram ya YouTube par lagi post nahi hategi."}{youtube && post.status === "scheduled" && " YouTube par ye pehle se schedule hai, wahan se YouTube Studio me hatana hoga."}</p>
          <button type="button" className={`${textButton} text-red-600 dark:text-red-300`} disabled={busy} onClick={() => void run(() => api(`posts/${post.id}`, "DELETE"))}>Haan, hatayein</button>
          <button type="button" className={textButton} disabled={busy} onClick={() => setAsking(false)}>Nahi</button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap">
          {post.targets.some((t) => t.canRetry) && <button type="button" className={`${textButton} text-emerald-700 dark:text-emerald-300`} disabled={busy} onClick={() => void run(() => api(`posts/${post.id}`, "PATCH", { action: "retry" }))}>Dobara try karein</button>}
          {post.status === "scheduled" && !post.targets.some((t) => t.platform === "youtube") && <button type="button" className={`${textButton} text-emerald-700 dark:text-emerald-300`} disabled={busy} onClick={() => void run(() => api(`posts/${post.id}`, "PATCH", { action: "time", publishAtMs: null }))}>Abhi post karein</button>}
          {post.status !== "publishing" && <button type="button" className={`${textButton} text-red-600 dark:text-red-300`} onClick={() => setAsking(true)}>{post.status === "scheduled" ? "Cancel karein" : "List se hatayein"}</button>}
        </div>
      )}
    </li>
  );
}

const TABS = [["scheduled", "Aane wali"], ["published", "Ho gayi"], ["failed", "Problem"]] as const;
type Tab = (typeof TABS)[number][0];
const tabOf = (p: Post): Tab => (p.status === "published" ? "published" : p.status === "failed" || p.status === "partial" ? "failed" : "scheduled");

export default function PostList({ posts, onChange }: { posts: Post[]; onChange: () => Promise<void> }) {
  const [tab, setTab] = useState<Tab>("scheduled");
  const shown = posts.filter((p) => tabOf(p) === tab);
  if (tab === "scheduled") shown.sort((a, b) => (a.publishAtMs ?? a.createdAtMs) - (b.publishAtMs ?? b.createdAtMs));
  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Posts" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)} className={`min-h-[44px] rounded-lg text-sm font-semibold ${tab === id ? "bg-white shadow-sm dark:bg-white/15" : "text-slate-600 dark:text-slate-400"}`}>
            {label} ({posts.filter((p) => tabOf(p) === id).length})
          </button>
        ))}
      </div>
      {shown.length ? <ul className="space-y-3">{shown.map((p) => <PostCard key={p.id} post={p} onChange={onChange} />)}</ul> : <p className={`${hintClass} py-4 text-center`}>Yahan abhi kuch nahi hai.</p>}
    </div>
  );
}
