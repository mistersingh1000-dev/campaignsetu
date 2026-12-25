"use client";

import type { GoogleAdInput, GoogleAdsConnection, GoogleAdStatus, GoogleChannel } from "@/lib/google-ad-maker";

export type GoogleAd = {
  id: string;
  channel: GoogleChannel;
  name: string;
  status: GoogleAdStatus;
  input: GoogleAdInput;
  startedAt: string | null;
  endsOn: string | null;
  lastError: string | null;
};
export type Conn = { connection: GoogleAdsConnection };

export const CHANNEL = {
  search: { path: "/dashboard/google-ads", name: "Google" },
  youtube: { path: "/dashboard/youtube-ads", name: "YouTube" },
} as const;

export const signInLink = (next: string) => `/api/google/authorize?product=ads&next=${encodeURIComponent(next)}`;

export const RESULT_TEXT: Record<string, string> = {
  cancelled: "Google sign in poora nahi hua. Dobara try karein.",
  error: "Google sign in nahi hua. Dobara try karein.",
  missing_permission: "Google ke page par Google Ads wali permission tick karna zaroori hai. Dobara sign in karke use tick karein.",
  not_configured: "Google sign in abhi site par chalu nahi hua hai.",
};

const tone = (on: boolean) => (on ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100" : "border-slate-300 bg-white dark:border-white/20 dark:bg-white/5");

/** One answer out of a few short ones. */
export function Chip({ on, onClick, children, disabled }: { on: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={`min-h-[44px] rounded-xl border px-4 py-2 text-left text-base font-medium disabled:opacity-50 ${tone(on)}`}>{children}</button>;
}

/** An answer that can be picked together with others; the square box says so. */
export function TickChip({ on, onClick, title, detail, disabled }: { on: boolean; onClick: () => void; title: string; detail?: string; disabled?: boolean }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} disabled={disabled} onClick={onClick} className={`flex min-h-[48px] w-full items-start gap-3 rounded-xl border px-4 py-3 text-left disabled:opacity-50 ${tone(on)}`}>
      <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border-2 text-xs font-bold ${on ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-400"}`}>{on && "✓"}</span>
      <span className="min-w-0"><span className="block break-words font-medium">{title}</span>{detail && <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400">{detail}</span>}</span>
    </button>
  );
}
