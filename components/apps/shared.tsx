"use client";

import { useState } from "react";
import { ghostButton, primaryButton } from "@/components/ads/shared";
import type { AppProject } from "@/lib/maker/app-store";

export type App = AppProject;

export async function appsApi<T = any>(path = "", method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api/apps${path}`, {
    method,
    cache: "no-store",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Abhi ye kaam nahi hua. Dobara try karein.");
  return data;
}

export const boxClass = "rounded-xl border border-slate-300 p-4 dark:border-white/20";
export const linkClass = "font-semibold text-emerald-700 underline dark:text-emerald-300";

export function CopyButton({ value, label, main = false }: { value: string; label: string; main?: boolean }) {
  const [state, setState] = useState<"" | "done" | "failed">("");
  return (
    <div className={main ? "w-full" : "shrink-0"}>
      <button
        type="button"
        aria-label={main ? undefined : label}
        className={main ? `${primaryButton} w-full` : `${ghostButton} !px-4`}
        onClick={() => void navigator.clipboard.writeText(value).then(() => setState("done")).catch(() => setState("failed"))}
      >{state === "done" ? "Copy ho gaya" : main ? label : "Copy"}</button>
      <p role="status" className="text-sm text-red-700 dark:text-red-300">{state === "failed" ? "Copy nahi hua. Text ko daba kar copy karein." : ""}</p>
    </div>
  );
}
