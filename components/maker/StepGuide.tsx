"use client";

import { useEffect, useRef, useState } from "react";
import { ghostButton, hintClass, primaryButton } from "@/components/ads/shared";

export type GuidePhase = { id: string; title: string };
export type GuideItem = { id: string; phase: string; title: string; points: string[]; note?: string; links?: { label: string; href: string }[] };

/**
 * A long job shown one step at a time. The first unfinished step opens by itself, and any
 * other step can be opened from the list. `extra` draws a tool inside a step, such as a copy box.
 */
export default function StepGuide<T extends GuideItem>({ phases, steps, done, onDone, extra, finished }: {
  phases: GuidePhase[];
  steps: T[];
  done: string[];
  onDone: (done: string[]) => void;
  extra?: (step: T) => React.ReactNode;
  finished: string;
}) {
  const next = steps.find((s) => !done.includes(s.id));
  const [open, setOpen] = useState<string | null>(next?.id || null);
  const moved = useRef(false);
  const card = useRef<HTMLLIElement>(null);
  const count = steps.filter((s) => done.includes(s.id)).length;
  const percent = steps.length ? Math.round((count / steps.length) * 100) : 0;

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    card.current?.scrollIntoView({ block: "start" });
    card.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }, [open]);

  function show(id: string | null) {
    moved.current = id !== null;
    setOpen(id);
  }
  function finish(id: string) {
    const now = [...done, id];
    onDone(now);
    const from = steps.findIndex((s) => s.id === id);
    show(([...steps.slice(from), ...steps.slice(0, from)].find((s) => !now.includes(s.id)) || null)?.id || null);
  }

  return (
    <div className="space-y-6">
      <div>
        <div role="progressbar" aria-label="Kitna kaam ho gaya" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${percent}%` }} /></div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{next ? `${steps.length} me se ${count} kaam pure` : finished}</p>
      </div>
      {phases.map((phase, index) => {
        const mine = steps.filter((s) => s.phase === phase.id);
        if (!mine.length) return null;
        const left = mine.filter((s) => !done.includes(s.id)).length;
        return (
          <section key={phase.id} aria-labelledby={`phase-${phase.id}`}>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <h2 id={`phase-${phase.id}`} className="text-lg font-bold">{index + 1}. {phase.title}</h2>
              <span className={`shrink-0 text-sm font-medium ${left ? "text-slate-600 dark:text-slate-400" : "text-emerald-700 dark:text-emerald-300"}`}>{left ? `${left} baaki` : "Pura"}</span>
            </div>
            <ol className="dash-card divide-y divide-slate-200 dark:divide-white/10">
              {mine.map((step) => {
                const isDone = done.includes(step.id);
                const isOpen = open === step.id;
                return (
                  <li key={step.id} ref={isOpen ? card : undefined} className="scroll-mt-20">
                    <button type="button" aria-expanded={isOpen} onClick={() => show(isOpen ? null : step.id)} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left">
                      <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-sm font-bold ${isDone ? "bg-emerald-600 text-white" : step === next ? "border-2 border-emerald-600" : "border-2 border-slate-300 dark:border-white/30"}`}>{isDone ? "✓" : ""}</span>
                      <span className={`min-w-0 flex-1 ${isDone && !isOpen ? "text-slate-600 dark:text-slate-400" : "font-semibold"}`}>{step.title}<span className="sr-only">{isDone ? ": ho gaya" : ": baaki hai"}</span></span>
                      <svg aria-hidden viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 text-slate-500 ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2}><path d="m6 9 6 6 6-6" /></svg>
                    </button>
                    {isOpen && (
                      <div className="space-y-4 px-4 pb-5">
                        <ol className="list-decimal space-y-2.5 pl-5 text-base leading-relaxed marker:font-semibold marker:text-slate-500">
                          {step.points.map((point) => <li key={point} className="break-words pl-1">{point}</li>)}
                        </ol>
                        {step.note && <p className="rounded-xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{step.note}</p>}
                        {extra?.(step)}
                        {step.links?.map((link) => <a key={link.href} className={`${ghostButton} w-full`} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>)}
                        {isDone
                          ? <button type="button" className={`min-h-[44px] font-semibold underline ${hintClass}`} onClick={() => onDone(done.filter((id) => id !== step.id))}>Ye kaam abhi baaki hai</button>
                          : <button type="button" className={`${primaryButton} w-full`} onClick={() => finish(step.id)}>Ho gaya, agla step</button>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
