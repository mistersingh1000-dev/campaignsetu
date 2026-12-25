"use client";

import { useCallback, useEffect, useState } from "react";
import { CopyButton } from "@/components/apps/shared";
import { SuggestedTools } from "@/components/video/VideoTools";
import AiConnect from "@/components/maker/AiConnect";
import { ghostButton, hintClass, inputClass, linkClass, makerApi, primaryButton, Problem } from "@/components/maker/shared";
import { aiProvider, type AiProvider } from "@/lib/maker/ai-providers";
import { blanks, promptTools } from "@/lib/maker/prompt-brief";
import type { SavedPrompt } from "@/lib/maker/prompt-store";

const QUICK = ["Chhota karein", "Aur detail dalein", "Hindi me likhein", "Aasan bhasha me"];

type Props = {
  prompt: SavedPrompt;
  onPrompt: (p: SavedPrompt) => void;
  /** Just made: a connected AI rewrites it without another tap. */
  auto: boolean;
  onAuto: () => void;
  onAnswers: () => void;
};

export default function PromptResult({ prompt, onPrompt, auto, onAuto, onAnswers }: Props) {
  const [words, setWords] = useState(prompt.result);
  const [change, setChange] = useState("");
  const [provider, setProvider] = useState<AiProvider | null>(null);
  const [working, setWorking] = useState<"" | "ai" | "save">("");
  const [error, setError] = useState("");
  const edited = words !== prompt.result;
  const missing = blanks(words);
  const name = aiProvider(provider)?.name;

  useEffect(() => setWords(prompt.result), [prompt.result]);

  const run = useCallback(async (kind: "ai" | "save", work: () => Promise<{ prompt: SavedPrompt }>) => {
    setWorking(kind);
    setError("");
    try {
      onPrompt((await work()).prompt);
      return true;
    } catch (e: any) {
      setError(e.message);
      return false;
    } finally {
      setWorking("");
    }
  }, [onPrompt]);

  const save = () => makerApi<{ prompt: SavedPrompt }>(`prompts/${prompt.id}`, "PUT", { result: words });
  const polish = useCallback((wanted = "") => makerApi<{ prompt: SavedPrompt }>(`prompts/${prompt.id}/polish`, "POST", { provider, change: wanted }), [prompt.id, provider]);

  useEffect(() => {
    if (!auto || !provider || working) return;
    onAuto();
    void run("ai", () => polish());
  }, [auto, provider, working, onAuto, run, polish]);

  const improve = async (wanted: string) => {
    // The AI must change what the customer sees, including their own edits.
    if (await run("ai", async () => { if (edited) onPrompt((await save()).prompt); return polish(wanted); })) setChange("");
  };

  return (
    <div className="mt-2 space-y-6">
      <section className="space-y-3">
        <h1 className="font-display text-2xl font-bold">Aapka prompt taiyaar hai</h1>
        <p role="status" className={hintClass}>
          {working === "ai" ? `${name} ise professional bana raha hai…` : prompt.ai ? `${aiProvider(prompt.ai)!.name} ne aapke liye likha hai.` : "Aapke jawaabon se bana hai."}{" "}
          <button type="button" className={`${linkClass} min-h-[32px]`} disabled={Boolean(working)} onClick={onAnswers}>Jawaab badlein</button>
        </p>
        <textarea aria-label="Prompt" className={`${inputClass} ${working === "ai" ? "animate-pulse motion-reduce:animate-none" : ""}`} rows={16} maxLength={20_000} readOnly={Boolean(working)} value={words} onChange={(e) => setWords(e.target.value)} />
        {missing.length > 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">Inki jagah apni detail likhein: {missing.join(", ")}</p>}
        {error && <Problem>{error}</Problem>}
        <CopyButton key={words} value={words} label="Prompt copy karein" main />
        <div className="flex gap-3 empty:hidden">
          {edited && <button type="button" className={`${ghostButton} flex-1`} disabled={Boolean(working) || !words.trim()} onClick={() => void run("save", save)}>Badlaav save karein</button>}
          {!edited && prompt.previous && <button type="button" className={`${ghostButton} flex-1`} disabled={Boolean(working)} onClick={() => void run("save", () => makerApi(`prompts/${prompt.id}`, "PUT", { undo: true }))}>Pichla version</button>}
        </div>
      </section>

      {prompt.brief.use === "video" ? <SuggestedTools brief={prompt.brief} /> : <section>
        <h2 className="font-semibold">Copy karke yahan paste karein</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {promptTools(prompt.brief).map((t) => <a key={t.id} href={t.url} target="_blank" rel="noopener noreferrer" className={`${ghostButton} flex-1 !px-3`}>{t.label}</a>)}
        </div>
      </section>}

      {provider && (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void improve(change); }}>
          <label className="block font-semibold">Kuch badalna hai?
            <textarea className={inputClass} rows={2} maxLength={1000} placeholder="Jaise: isme mera phone number bhi jodo" value={change} onChange={(e) => setChange(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">{QUICK.map((q) => <button key={q} type="button" className="dash-btn-ghost min-h-[44px]" disabled={Boolean(working)} onClick={() => void improve(q)}>{q}</button>)}</div>
          <button className={`${primaryButton} w-full`} disabled={Boolean(working) || !change.trim()}>{name} se badalwayein</button>
        </form>
      )}

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">AI se professional banwayein</h2>
          <p className={hintClass}>Apna AI ek baar jodein. Uske baad har prompt wahi AI apne aap likhega.</p>
        </div>
        <AiConnect onChange={setProvider} />
        {provider && <button type="button" className={`${ghostButton} w-full`} disabled={Boolean(working)} onClick={() => void run("ai", () => polish())}>{prompt.ai ? `${name} se naya likhwayein` : `${name} se professional banwayein`}</button>}
      </section>
    </div>
  );
}
