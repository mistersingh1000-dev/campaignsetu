"use client";

import { useRef, useState } from "react";
import { missingAnswers, type Brief, type BriefStep } from "@/lib/maker/brief";
import type { MakerProject } from "@/lib/maker/store";
import BriefFields from "./BriefFields";
import { ghostButton, hintClass, primaryButton } from "./shared";

/** One question screen at a time, with the buttons fixed at the bottom. */
export default function BriefWizard({ steps, start, brief, edit, project, onProject, onDone, doneLabel, after }: {
  steps: BriefStep[]; start?: string; brief: Brief; edit: (change: Brief) => void;
  project?: MakerProject; onProject?: (p: MakerProject) => void; onDone: () => void; doneLabel: string;
  /** Extra help shown below the questions of a step, by step id. */
  after?: Record<string, React.ReactNode>;
}) {
  const [index, setIndex] = useState(Math.max(0, steps.findIndex((s) => s.id === start)));
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[index];
  const missing = missingAnswers([step], brief);
  const last = index === steps.length - 1;
  const go = (to: number) => {
    setIndex(to);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => heading.current?.focus());
  };
  return (
    <div className="pb-28">
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10" role="progressbar" aria-label="Sawaal" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1}>
        <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
      </div>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Sawaal {index + 1} / {steps.length}</p>
      <h1 ref={heading} tabIndex={-1} className="mt-3 font-display text-2xl font-bold outline-none">{step.title}</h1>
      {step.hint && <p className={`mt-1 ${hintClass}`}>{step.hint}</p>}
      <div className="mt-5"><BriefFields key={step.id} step={step} brief={brief} edit={edit} project={project} onProject={onProject} /></div>
      {after?.[step.id]}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-surface pb-[env(safe-area-inset-bottom)] lg:left-[260px] dark:border-white/10">
        <div className="mx-auto max-w-2xl px-4 py-3">
          {missing.length > 0 && <p className={`mb-2 ${hintClass}`}>Aage badhne ke liye: {missing.map((m) => m.label).join(", ")}</p>}
          <div className="flex gap-3">
            {index > 0 && <button type="button" className={ghostButton} onClick={() => go(index - 1)}>Peeche</button>}
            <button type="button" className={`${primaryButton} flex-1`} disabled={missing.length > 0} onClick={() => (last ? onDone() : go(index + 1))}>{last ? doneLabel : "Aage"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
