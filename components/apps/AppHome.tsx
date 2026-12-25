"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ghostButton, hintClass, primaryButton, Problem } from "@/components/ads/shared";
import { guideProgress } from "@/lib/maker/app-guide";
import { oneLine, text } from "@/lib/maker/brief";
import { appsApi, type App } from "./shared";

function AppCard({ app, onDelete, busy }: { app: App; onDelete: () => void; busy: boolean }) {
  const [sure, setSure] = useState(false);
  const progress = app.planned ? guideProgress(app.brief, app.done) : null;
  const name = oneLine(text(app.brief, "name")) || "Nayi app";
  return (
    <li className="dash-card p-4">
      <h3 className="break-words font-semibold">{name}</h3>
      {progress ? (
        <>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${progress.percent}%` }} /></div>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{progress.next ? `Agla kaam: ${progress.next.title}` : "Saare kaam pure"}</p>
        </>
      ) : <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Sawalon ke jawab baaki hain</p>}
      {sure ? (
        <div className="mt-4 space-y-3">
          <p className="text-sm">Yahan ke jawab aur progress mit jayenge. Google Play par bani app par asar nahi padega.</p>
          <div className="flex gap-3">
            <button className={ghostButton} disabled={busy} onClick={() => setSure(false)}>Rehne dein</button>
            <button className="min-h-[48px] flex-1 rounded-xl bg-red-600 px-5 font-semibold text-white disabled:opacity-50" disabled={busy} onClick={onDelete}>Delete karein</button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex gap-3">
          <Link href={`/dashboard/app-maker/${app.id}`} className={`${primaryButton} flex-1`}>Aage badhein</Link>
          <button aria-label={`${name} delete karein`} className={ghostButton} onClick={() => setSure(true)}>Delete</button>
        </div>
      )}
    </li>
  );
}

const ROAD: [string, string][] = [
  ["Sawalon ke jawab dein", "Kaisi app, kya features, colour aur design. Prompt apne aap ban jata hai."],
  ["App banwayein", "Gemini, ChatGPT ya Claude se. Kya download karna hai aur kahan paste karna hai, sab likha hai."],
  ["Google Play Console kharidein", "Ek baar ke $25, seedha Google ko."],
  ["Upload aur testing", "Naye personal account me 12 log 14 din app chalate hain. Unhe bhejne wala message tayyar milta hai."],
  ["Google Play par live karein", "Google ki manzoori ke baad app sabko milti hai."],
];

export default function AppHome() {
  const router = useRouter();
  const [apps, setApps] = useState<App[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { appsApi<{ apps: App[] }>().then((d) => setApps(d.apps)).catch((e) => setError(e.message)); }, []);

  async function act(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 pb-24 pt-6">
      <header>
        <h1 className="font-display text-2xl font-bold">Apni Android app banayein</h1>
        <p className={`mt-2 ${hintClass}`}>Sawalon ke jawab dein, phir ek ek step karte jaayein. App banne se Google Play par live hone tak ka poora raasta yahin hai.</p>
        <button className={`${primaryButton} mt-4 w-full`} disabled={busy || !apps} onClick={() => void act(async () => { const { app } = await appsApi<{ app: App }>("", "POST", {}); router.push(`/dashboard/app-maker/${app.id}`); })}>Nayi app shuru karein</button>
      </header>
      {error && <Problem>{error}</Problem>}
      {!apps && !error && <p className={hintClass}>Load ho raha hai…</p>}
      {apps && apps.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Aapki apps</h2>
          <ul className="space-y-3">{apps.map((app) => <AppCard key={app.id} app={app} busy={busy} onDelete={() => void act(async () => { await appsApi(`/${app.id}`, "DELETE"); setApps((all) => all && all.filter((a) => a.id !== app.id)); })} />)}</ul>
        </section>
      )}
      {apps && apps.length === 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Kaam aise hoga</h2>
          <ol className="dash-card divide-y divide-slate-200 dark:divide-white/10">
            {ROAD.map(([title, detail], n) => (
              <li key={title} className="flex gap-3 p-4">
                <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-600 text-sm font-bold text-white">{n + 1}</span>
                <div><p className="font-semibold">{title}</p><p className={hintClass}>{detail}</p></div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
