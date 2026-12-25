"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ghostButton, hintClass, primaryButton, Problem } from "@/components/ads/shared";
import StepGuide from "@/components/maker/StepGuide";
import { appMissing, appSteps, appWarnings } from "@/lib/maker/app-brief";
import { APP_PHASES, appGuide } from "@/lib/maker/app-guide";
import { oneLine, text, type Brief } from "@/lib/maker/brief";
import AppTools from "./AppTools";
import Questions from "./Questions";
import { appsApi, linkClass, type App } from "./shared";

type Change = Partial<Pick<App, "brief" | "done" | "testStart" | "planned">>;

export default function AppProject({ id }: { id: string }) {
  const [app, setApp] = useState<App | null>(null);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "failed">("saved");
  const [step, setStep] = useState(0);
  const [asking, setAsking] = useState(true);
  const [busy, setBusy] = useState(false);
  const pending = useRef<Change>({});
  const queue = useRef<Promise<void>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    appsApi<{ app: App }>(`/${id}`).then(({ app: saved }) => {
      setApp(saved);
      setAsking(!saved.planned);
      const steps = appSteps(saved.brief);
      const first = appMissing(saved.brief)[0];
      // A new app starts at the first question; a half-finished one opens where an answer is missing.
      if (text(saved.brief, "path")) setStep(first ? Math.max(0, steps.findIndex((s) => s.id === first.step)) : steps.length);
    }).catch((e) => setError(e.message));
  }, [id]);

  /** Saves run one after another, so an older save can never overwrite a newer one. */
  const save = useCallback(() => {
    clearTimeout(timer.current);
    const next = queue.current.catch(() => {}).then(async () => {
      const change = pending.current;
      if (!Object.keys(change).length) return;
      pending.current = {};
      setSaveState("saving");
      try {
        await appsApi(`/${id}`, "PUT", change);
        setSaveState(Object.keys(pending.current).length ? "saving" : "saved");
      } catch (e) {
        pending.current = { ...change, ...pending.current };
        setSaveState("failed");
        throw e;
      }
    });
    queue.current = next;
    return next;
  }, [id]);

  const edit = useCallback((change: Change) => {
    pending.current = { ...pending.current, ...change };
    setApp((now) => now && { ...now, ...change });
    setSaveState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save().catch(() => {}), 700);
  }, [save]);

  useEffect(() => {
    const leave = () => { void save().catch(() => {}); };
    document.addEventListener("visibilitychange", leave);
    return () => { document.removeEventListener("visibilitychange", leave); leave(); };
  }, [save]);

  if (!app) return error
    ? <div className="mx-auto max-w-2xl space-y-4 p-4"><Problem>{error}</Problem><Link href="/dashboard/app-maker" className={ghostButton}>Wapas jaayein</Link></div>
    : <p className="p-6 text-sm">Load ho raha hai…</p>;

  const top = () => {
    setError("");
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => heading.current?.focus());
  };
  const go = (to: number) => {
    setStep(to);
    void save().catch(() => {});
    top();
  };
  const { brief } = app;
  const name = oneLine(text(brief, "name")) || "Nayi app";
  const bar = (
    <div className="flex min-h-[44px] items-center justify-between gap-3">
      <Link href="/dashboard/app-maker" className="font-semibold text-emerald-700 dark:text-emerald-300">← Saari apps</Link>
      <span role="status" className="text-sm text-slate-600 dark:text-slate-400">{saveState === "saved" ? "Saved" : saveState === "saving" ? "Save ho raha hai…" : "Save nahi hua, internet check karein"}</span>
    </div>
  );
  const warnings = appWarnings(brief);
  const warningList = warnings.length > 0 && (
    <section className="rounded-xl bg-amber-50 p-4 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
      <h2 className="font-semibold">Shuru karne se pehle ye jaan lein</h2>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
    </section>
  );

  if (!asking) return (
    <div className="mx-auto w-full max-w-2xl space-y-5 px-4 pb-24 pt-4">
      <div>
        {bar}
        <h1 ref={heading} tabIndex={-1} className="mt-3 break-words font-display text-2xl font-bold outline-none">{name}</h1>
        <p className={`mt-1 ${hintClass}`}>Ek kaam poora karein, phir agla apne aap khulega. <button type="button" className={`min-h-[32px] ${linkClass}`} onClick={() => { setAsking(true); setStep(0); top(); }}>Jawab badlein</button></p>
      </div>
      {warningList}
      <StepGuide
        phases={APP_PHASES}
        steps={appGuide(brief)}
        done={app.done}
        onDone={(done) => edit({ done })}
        finished="Saare kaam pure. Badhai ho!"
        extra={(s) => s.tool && <AppTools tool={s.tool} brief={brief} testStart={app.testStart} onTestStart={(testStart) => edit({ testStart })} />}
      />
    </div>
  );

  const steps = appSteps(brief);
  const index = Math.min(step, steps.length);
  const current = steps[index];
  const missing = appMissing(brief);
  const here = current ? missing.filter((m) => m.step === current.id) : [];

  async function plan() {
    setBusy(true);
    setError("");
    try {
      edit({ planned: true });
      await save();
      setAsking(false);
      top();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-32 pt-4">
      {bar}
      <div role="progressbar" aria-label="Sawal" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={index} className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${(index / steps.length) * 100}%` }} /></div>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{current ? `Sawal ${index + 1} / ${steps.length}` : "Aakhri jaanch"}</p>
      <h1 ref={heading} tabIndex={-1} className="mt-4 font-display text-2xl font-bold outline-none">{current ? current.title : "Sab theek hai?"}</h1>
      {current?.hint && <p className={`mt-1 ${hintClass}`}>{current.hint}</p>}
      {error && <div className="mt-4"><Problem>{error}</Problem></div>}

      <div className="mt-5">
        {current ? <Questions key={current.id} step={current} brief={brief} onChange={(change: Brief) => edit({ brief: { ...brief, ...change } })} /> : (
          <div className="space-y-5">
            {warningList}
            <ul className="dash-card divide-y divide-slate-200 dark:divide-white/10">
              {steps.map((s, n) => {
                const left = missing.some((m) => m.step === s.id);
                const words = s.fields.flatMap((f) => {
                  const value = f.kind === "files" ? "" : brief[f.id];
                  if (f.kind === "one" || f.kind === "many") return f.options.filter((o) => (Array.isArray(value) ? value.includes(o.id) : value === o.id)).map((o) => o.label);
                  return typeof value === "string" && value.trim() ? [oneLine(value)] : [];
                }).join(", ");
                return (
                  <li key={s.id}>
                    <button type="button" onClick={() => go(n)} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left">
                      <span className="min-w-0 flex-1"><span className="block text-sm text-slate-600 dark:text-slate-400">{s.title}</span><span className="line-clamp-2 break-words font-medium">{words || (left ? "Jawab baaki hai" : "Khaali")}</span></span>
                      <span className={`shrink-0 text-sm font-semibold ${left ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300"}`}>{left ? "Bharein" : "Badlein"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:left-[260px] dark:border-white/10 dark:bg-[#0d1424]">
        <div className="mx-auto max-w-2xl px-4 py-3">
          {here.length > 0 && index > 0 && <p className="mb-2 text-sm text-slate-600 dark:text-slate-400">Baaki: {here.map((m) => m.label).join(", ")}</p>}
          <div className="flex gap-3">
            {index > 0 && <button type="button" className={ghostButton} onClick={() => go(index - 1)}>Peeche</button>}
            {current
              ? <button type="button" className={`${primaryButton} flex-1`} disabled={here.length > 0} onClick={() => go(index + 1)}>Aage</button>
              : <button type="button" className={`${primaryButton} flex-1`} disabled={missing.length > 0 || busy} onClick={() => void plan()}>{busy ? "Ban raha hai…" : missing.length ? `${missing.length} jawab baaki` : app.planned ? "Steps par wapas jaayein" : "Mera plan banayein"}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
