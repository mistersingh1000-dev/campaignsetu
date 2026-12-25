"use client";

import type { Platform, PostKind } from "@/lib/social-post";
import type { PostStatus } from "@/lib/social-queue";

export { ghostButton, hintClass, inputClass, primaryButton, Problem } from "@/components/ads/shared";

export type Account = { id: string; platform: Platform; accountName: string; username: string | null };
export type AccountsInfo = {
  socialEnabled: boolean;
  storageReady: boolean;
  canReuseToken: boolean;
  config: { twitter: boolean };
  youtube: { available: boolean; connected: boolean; needsReconnect: boolean };
  accounts: Account[];
};
export type PostTarget = { key: string; platform: Platform; name: string; state: "uploading" | "waiting" | "done" | "failed"; error: string | null; link: string | null; notes: string[]; canRetry: boolean };
export type Post = { id: string; kind: PostKind; title: string; caption: string; status: PostStatus; publishAtMs: number | null; createdAtMs: number; targets: PostTarget[] };

export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api/social/${path}`, {
    method,
    cache: "no-store",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Abhi ye kaam nahi hua. Dobara try karein.");
  return data;
}

/** Everything the customer can post to, with YouTube as one more account. */
export const postAccounts = (info: AccountsInfo): Account[] => [
  ...info.accounts.filter((a) => a.platform !== ("whatsapp" as string)),
  ...(info.youtube.connected ? [{ id: "youtube", platform: "youtube" as const, accountName: "YouTube channel", username: null }] : []),
];

export const when = (ms: number) => new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export const chip = (on: boolean) =>
  `min-h-[44px] rounded-xl border px-4 py-2 text-left text-base font-medium ${on ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200" : "border-slate-300 bg-white dark:border-white/20 dark:bg-white/5"}`;

const LETTER: Record<Platform, [string, string]> = {
  facebook: ["f", "bg-[#1877f2]"],
  instagram: ["Ig", "bg-[#d62976]"],
  youtube: ["▶", "bg-[#e00]"],
  twitter: ["X", "bg-black"],
};
export function PlatformMark({ platform }: { platform: Platform }) {
  const [letter, color] = LETTER[platform];
  return <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-bold text-white ${color}`}>{letter}</span>;
}

export function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        {hint && <p className="mt-0.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function AccountPicker({ accounts, selected, onChange }: { accounts: Account[]; selected: string[]; onChange: (ids: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {accounts.map((a) => {
        const on = selected.includes(a.id);
        return (
          <button key={a.id} type="button" aria-pressed={on} className={`${chip(on)} flex max-w-full items-center gap-2`} onClick={() => onChange(on ? selected.filter((id) => id !== a.id) : [...selected, a.id])}>
            <PlatformMark platform={a.platform} />
            <span className="min-w-0 truncate">{a.username ? `@${a.username}` : a.accountName}</span>
            {on && <span aria-hidden>✓</span>}
          </button>
        );
      })}
    </div>
  );
}

export function FileButton({ label, accept, multiple, disabled, primary, onFiles }: { label: string; accept: string; multiple?: boolean; disabled?: boolean; primary?: boolean; onFiles: (files: File[]) => void }) {
  return (
    <label className={`${primary ? "dash-btn-primary" : "dash-btn-ghost"} min-h-[48px] w-full cursor-pointer rounded-xl px-5 text-base focus-within:ring-2 focus-within:ring-emerald-500 ${disabled ? "pointer-events-none opacity-50" : ""}`}>
      {label}
      <input type="file" className="sr-only" accept={accept} multiple={multiple} disabled={disabled} onChange={(e) => { const files = [...(e.target.files || [])]; e.target.value = ""; if (files.length) onFiles(files); }} />
    </label>
  );
}

export type YoutubeChoice = { visibility: "public" | "unlisted" | "private"; madeForKids: boolean };
export function YoutubeSettings({ value, onChange, scheduled }: { value: YoutubeChoice; onChange: (v: YoutubeChoice) => void; scheduled: boolean }) {
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-white/10">
      <p className="font-semibold">YouTube settings</p>
      {scheduled ? <p className="text-sm text-slate-600 dark:text-slate-400">Video apne time tak private rahega, phir YouTube use public kar dega.</p> : (
        <label className="block text-sm font-medium">Kaun dekh sakta hai
          <select className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base dark:border-white/20 dark:bg-[#0d1424]" value={value.visibility} onChange={(e) => onChange({ ...value, visibility: e.target.value as YoutubeChoice["visibility"] })}>
            <option value="public">Sab log (public)</option>
            <option value="unlisted">Jiske paas link ho (unlisted)</option>
            <option value="private">Sirf main (private)</option>
          </select>
        </label>
      )}
      <label className="flex min-h-[44px] items-center gap-3 text-base">
        <input type="checkbox" className="h-5 w-5 shrink-0 accent-emerald-600" checked={value.madeForKids} onChange={(e) => onChange({ ...value, madeForKids: e.target.checked })} />
        Ye video khaas bachchon ke liye bana hai
      </label>
    </div>
  );
}
