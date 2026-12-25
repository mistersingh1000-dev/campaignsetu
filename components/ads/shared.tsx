"use client";

import type { AdConnection, AdDraftInput, AdStatus } from "@/lib/ad-maker";

export type Ad = {
  id: string;
  name: string;
  status: AdStatus;
  input: AdDraftInput;
  startedAt: string | null;
  lastError: string | null;
  updatedAt: string;
};

export type ConnectionInfo = { connection: AdConnection; canReuseToken: boolean; hasAppSecret: boolean; whatsappConnected: boolean };

export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api/ads/${path}`, {
    method,
    cache: "no-store",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Abhi ye kaam nahi hua. Dobara try karein.");
  return data;
}

// 16px text stops iPhones from zooming in when a field is tapped.
export const inputClass =
  "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-white/20 dark:bg-white/5";
export const primaryButton = "dash-btn-primary min-h-[48px] rounded-xl px-5 text-base disabled:cursor-not-allowed disabled:opacity-50";
export const ghostButton = "dash-btn-ghost min-h-[48px] rounded-xl px-5 text-base disabled:cursor-not-allowed disabled:opacity-50";
export const hintClass = "text-sm leading-relaxed text-slate-600 dark:text-slate-400";

export function Problem({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{children}</p>;
}
