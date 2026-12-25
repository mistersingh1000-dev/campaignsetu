"use client";

import { useEffect, useState } from "react";
import { AI_PROVIDERS, type AiProvider } from "@/lib/maker/ai-providers";
import { missingAnswers } from "@/lib/maker/brief";
import type { MakerKind } from "@/lib/maker/kinds";
import { MAX_PROMPT } from "@/lib/maker/limits";
import AiConnect from "./AiConnect";
import { ghostButton, hintClass, inputClass, linkClass, primaryButton } from "./shared";
import type { MakerProjectState } from "./useMakerProject";

/** What the AI is writing right now. */
export function BuildProgress({ written }: { written: string }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  const files = [...written.matchAll(/^===FILE:\s*(.+?)\s*===/gm)].map((m) => m[1]);
  return (
    <div role="status" className="dash-card space-y-3 p-5">
      <div className="flex items-center gap-3">
        <span aria-hidden className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent motion-reduce:animate-none" />
        <p className="font-semibold">{files.length ? `${files[files.length - 1]} likh raha hai…` : "AI aapki details padh raha hai…"}</p>
        <span aria-hidden className="ml-auto text-sm tabular-nums text-slate-600 dark:text-slate-400">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
      </div>
      {files.length > 1 && <ul className="space-y-1 text-sm">{files.slice(0, -1).map((f) => <li key={f}><span className="font-bold text-emerald-700 dark:text-emerald-300">✓</span> {f}</li>)}</ul>}
      <p className={hintClass}>Isme 5 minute tak lag sakte hain. Page band ho jaye to bhi kaam chalta rahega.</p>
    </div>
  );
}

/** Missing answers, the prompt, the AI account and the button that starts everything. */
export default function BuildPanel({ kind, state, onQuestion, button }: { kind: MakerKind; state: MakerProjectState; onQuestion: (step: string) => void; button: string }) {
  const project = state.project!;
  const [provider, setProvider] = useState<AiProvider | null>(null);
  const [answer, setAnswer] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const missing = missingAnswers(kind.steps, project.brief);
  const prompt = project.prompt || kind.prompt(project.brief, project.files);

  if (missing.length > 0) {
    return (
      <div className="dash-card space-y-3 p-4">
        <h2 className="font-semibold">Pehle ye bata dein</h2>
        <ul className="space-y-2">{missing.map((m) => <li key={m.label}><button type="button" className={`${ghostButton} w-full justify-between`} onClick={() => onQuestion(m.step)}>{m.label}<span aria-hidden>→</span></button></li>)}</ul>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <details className="dash-card p-4">
        <summary className="min-h-[28px] cursor-pointer font-semibold">Prompt taiyaar hai. Dekhein ya badlein</summary>
        <p className={`mt-2 ${hintClass}`}>Ye aapke jawaabon se apne aap bana hai.</p>
        <textarea aria-label="Prompt" className={`${inputClass} font-mono !text-sm`} rows={14} maxLength={MAX_PROMPT} value={prompt} onChange={(e) => state.edit({ prompt: e.target.value })} />
        {project.prompt && <p className={`mt-2 ${hintClass}`}>Aapne prompt khud badla hai, isliye naye jawaab isme nahi judenge. <button type="button" className={`${linkClass} min-h-[44px]`} onClick={() => state.edit({ prompt: "" })}>Jawaabon se dobara banayein</button></p>}
      </details>

      <section className="space-y-4">
        <h2 className="text-lg font-bold">AI account</h2>
        <AiConnect onChange={setProvider} />
        <button type="button" className={`${primaryButton} w-full`} disabled={!provider} onClick={() => void state.build(provider!)}>{button}</button>
      </section>

      <details className="dash-card p-4">
        <summary className="min-h-[28px] cursor-pointer font-semibold">API key nahi hai? Apni chat se banayein</summary>
        <ol className={`mt-3 list-decimal space-y-3 pl-5 ${hintClass}`}>
          <li>Prompt copy karein.
            <button type="button" className={`${ghostButton} mt-2 w-full`} onClick={() => void navigator.clipboard.writeText(prompt).then(() => setCopied(true)).catch(() => state.setError("Copy nahi hua. Upar prompt kholkar copy karein."))}>{copied ? "Copy ho gaya" : "Prompt copy karein"}</button>
          </li>
          <li>Apni chat kholein, prompt paste karein{project.files.length > 0 && " aur apni photos bhi lagayein"}.
            <span className="mt-2 grid grid-cols-3 gap-2">{AI_PROVIDERS.map((p) => <a key={p.id} href={p.chatUrl} target="_blank" rel="noopener noreferrer" className={`${ghostButton} !px-2`}>{p.name}</a>)}</span>
          </li>
          <li>AI ka poora jawaab copy karke yahan paste karein.
            <textarea aria-label="AI ka jawaab" className={`${inputClass} font-mono !text-sm`} rows={6} value={answer} onChange={(e) => setAnswer(e.target.value)} />
            <button type="button" className={`${primaryButton} mt-2 w-full`} disabled={busy || answer.trim().length < 50} onClick={async () => {
              setBusy(true);
              try { await state.replaceCode({ answer }); setAnswer(""); } catch (e: any) { state.setError(e.message); window.scrollTo({ top: 0 }); } finally { setBusy(false); }
            }}>{busy ? "Lag raha hai…" : "Isse banayein"}</button>
          </li>
        </ol>
      </details>
    </div>
  );
}
