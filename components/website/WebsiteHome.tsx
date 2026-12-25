"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { missingAnswers } from "@/lib/maker/brief";
import type { MakerProject } from "@/lib/maker/store";
import { readGoLive } from "@/lib/website/go-live";
import { websiteSteps } from "@/lib/website/questions";
import { ghostButton, hintClass, makerApi, primaryButton, Problem } from "@/components/maker/shared";

function status(project: MakerProject): [string, string] {
  if (project.status === "building") return ["Ban rahi hai", "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"];
  if (readGoLive(project.live).done.includes("live")) return ["Live", "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"];
  if (project.status === "ready") return ["Taiyaar, live karna baaki", "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"];
  return [missingAnswers(websiteSteps, project.brief).length ? "Sawaal baaki" : "Banana baaki", "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"];
}

export default function WebsiteHome() {
  const router = useRouter();
  const [projects, setProjects] = useState<MakerProject[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { makerApi<{ projects: MakerProject[] }>("projects?kind=website").then((d) => setProjects(d.projects)).catch((e) => setError(e.message)); }, []);

  async function create() {
    setBusy(true);
    setError("");
    try {
      const { project } = await makerApi<{ project: MakerProject }>("projects", "POST", { kind: "website" });
      router.push(`/dashboard/website-maker/${project.id}`);
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 pb-24 pt-6">
      <header>
        <h1 className="font-display text-2xl font-bold">Apni website banayein</h1>
        <p className={`mt-2 ${hintClass}`}>Aap sawaalon ke jawaab dein, AI poori website bana deta hai. Phir usi panel se domain, hosting aur live karne tak ka rasta milta hai.</p>
        <button className={`${primaryButton} mt-4 w-full`} disabled={busy} onClick={() => void create()}>{busy ? "Khul raha hai…" : "Nayi website banayein"}</button>
      </header>
      {error && <Problem>{error}</Problem>}
      {projects && projects.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Aapki websites</h2>
          <ul className="space-y-3">
            {projects.map((p) => {
              const [label, tone] = status(p);
              return (
                <li key={p.id} className="dash-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="min-w-0 break-words font-semibold">{p.name}</h3>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{label}</span>
                  </div>
                  <Link href={`/dashboard/website-maker/${p.id}`} className={`${ghostButton} mt-3 w-full`}>Kholein</Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {projects?.length === 0 && (
        <ol className="dash-card divide-y divide-slate-200 dark:divide-white/10">
          {[["Sawaal", "Business, rang, design, photo aur sample. Lagbhag 5 minute."], ["Website", "Prompt apne aap banta hai. Gemini, ChatGPT ya Claude us se website banata hai."], ["Live", "Domain, hosting, dono ko jodna aur code upload karna, ek ek step me."]].map(([title, detail], i) => (
            <li key={title} className="flex gap-4 p-4"><span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-600 font-bold text-white">{i + 1}</span><span><span className="block font-semibold">{title}</span><span className={hintClass}>{detail}</span></span></li>
          ))}
        </ol>
      )}
      {!projects && !error && <p className={hintClass}>Load ho raha hai…</p>}
    </div>
  );
}
