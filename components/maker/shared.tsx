"use client";

import type { CodeFile } from "@/lib/maker/code";
import type { MakerProject } from "@/lib/maker/store";

export { ghostButton, hintClass, inputClass, primaryButton, Problem } from "@/components/ads/shared";

export const linkClass = "font-semibold text-emerald-700 underline dark:text-emerald-300";
export const choiceClass = (on: boolean) =>
  `rounded-xl border text-left transition ${on ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600 dark:bg-emerald-500/10" : "border-slate-300 bg-white dark:border-white/20 dark:bg-white/5"}`;

export type Opened = { project: MakerProject; code: CodeFile[] };

const FAILED = "Abhi ye kaam nahi hua. Dobara try karein.";

export async function makerApi<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api/maker/${path}`, {
    method, cache: "no-store",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  }).catch(() => { throw new Error("Internet check karein aur dobara try karein."); });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || FAILED);
  return data;
}

/** The connection broke while the AI was working. The server carries on, so ask it for the result. */
export class LostConnection extends Error {}

/** Builds the project and reports the text as the AI writes it. */
export async function makerBuild(id: string, body: { provider: string; change?: string }, onText: (chunk: string) => void): Promise<Opened> {
  const response = await fetch(`/api/maker/projects/${id}/build`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .catch(() => { throw new LostConnection(); });
  if (!response.ok || !response.body) throw new Error((await response.json().catch(() => ({}))).error || FAILED);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  for (;;) {
    const { done, value } = await reader.read().catch(() => { throw new LostConnection(); });
    if (done) throw new LostConnection();
    pending += decoder.decode(value, { stream: true });
    const lines = pending.split("\n");
    pending = lines.pop() || "";
    for (const line of lines) {
      const event = JSON.parse(line);
      if (event.error) throw new Error(event.error);
      if (event.project) return event;
      if (event.text) onText(event.text);
    }
  }
}

export const fileUrl = (projectId: string, fileId: string) => `/api/maker/projects/${projectId}/files/${fileId}`;
