"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { choiceClass, ghostButton, hintClass, makerApi, Problem } from "@/components/maker/shared";
import { PROMPT_USES, promptUse } from "@/lib/maker/prompt-brief";
import type { SavedPrompt } from "@/lib/maker/prompt-store";

/** Video prompts open in the AI Video section, which also suggests the tool. */
const sectionOf = (use: unknown) => (use === "video" ? "/dashboard/ai-video" : "/dashboard/prompt-maker");

function SavedCard({ prompt, busy, onDelete }: { prompt: SavedPrompt; busy: boolean; onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <li className="dash-card p-4">
      <h3 className="break-words font-semibold">{prompt.name}</h3>
      <p className={`mt-0.5 ${hintClass}`}>{promptUse(prompt.brief.use)?.label}</p>
      {sure && <p className="mt-3 text-sm">Ye prompt hamesha ke liye hat jayega.</p>}
      <div className="mt-3 flex gap-3">
        {sure ? (
          <>
            <button type="button" className={ghostButton} disabled={busy} onClick={() => setSure(false)}>Rehne dein</button>
            <button type="button" className="min-h-[48px] flex-1 rounded-xl bg-red-600 px-5 font-semibold text-white disabled:opacity-50" disabled={busy} onClick={onDelete}>Delete karein</button>
          </>
        ) : (
          <>
            <Link href={`${sectionOf(prompt.brief.use)}/${prompt.id}`} className={`${ghostButton} flex-1`}>Kholein</Link>
            <button type="button" aria-label={`${prompt.name} delete karein`} className={ghostButton} onClick={() => setSure(true)}>Delete</button>
          </>
        )}
      </div>
    </li>
  );
}

/** The customer's saved prompts. video = only those for videos. */
export function SavedPrompts({ title, video = false }: { title: string; video?: boolean }) {
  const [prompts, setPrompts] = useState<SavedPrompt[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { makerApi<{ prompts: SavedPrompt[] }>("prompts").then((d) => setPrompts(d.prompts)).catch((e) => setError(e.message)); }, []);

  async function remove(id: string) {
    setBusy(true);
    setError("");
    try {
      await makerApi(`prompts/${id}`, "DELETE");
      setPrompts((all) => all.filter((p) => p.id !== id));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const shown = video ? prompts.filter((p) => p.brief.use === "video") : prompts;
  if (!error && shown.length === 0) return null;
  return (
    <section>
      {error && <Problem>{error}</Problem>}
      {shown.length > 0 && <h2 className="mb-3 text-lg font-bold">{title}</h2>}
      <ul className="space-y-3">{shown.map((p) => <SavedCard key={p.id} prompt={p} busy={busy} onDelete={() => void remove(p.id)} />)}</ul>
    </section>
  );
}

export default function PromptHome() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-8 px-4 pb-24 pt-6">
      <section>
        <h1 className="font-display text-2xl font-bold">Prompt kis kaam ke liye chahiye?</h1>
        <p className={`mt-2 ${hintClass}`}>Apni baat seedhe shabdon me batayein. Professional prompt apne aap ban jayega.</p>
        <ul className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {PROMPT_USES.map((use) => (
            <li key={use.id}>
              <Link href={`${sectionOf(use.id)}/new?use=${use.id}`} className={`${choiceClass(false)} block h-full min-h-[92px] p-3.5 hover:border-emerald-600`}>
                <span className="block font-semibold">{use.label}</span>
                <span className={`mt-0.5 block ${hintClass}`}>{use.detail}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <SavedPrompts title="Aapke prompt" />
    </div>
  );
}
