"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import BriefWizard from "@/components/maker/BriefWizard";
import { ghostButton, linkClass, makerApi, Problem } from "@/components/maker/shared";
import ReferenceVideo from "@/components/video/ReferenceVideo";
import { promptSteps } from "@/lib/maker/prompt-brief";
import type { Brief } from "@/lib/maker/brief";
import type { SavedPrompt } from "@/lib/maker/prompt-store";
import PromptResult from "./PromptResult";

type Props = {
  id: string;
  /** Answers already known when a new prompt starts. */
  first: Brief;
  fresh: boolean;
  /** Opened from the AI Video section. */
  video?: boolean;
  /** Start with the reference video open. */
  reference?: boolean;
};

export default function PromptMaker({ id, first, fresh, video = false, reference = false }: Props) {
  const router = useRouter();
  const isNew = id === "new";
  const home = video ? "/dashboard/ai-video" : "/dashboard/prompt-maker";
  const [prompt, setPrompt] = useState<SavedPrompt | null>(null);
  const [brief, setBrief] = useState<Brief>(first);
  const [asking, setAsking] = useState(isNew);
  const [auto, setAuto] = useState(fresh);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isNew) makerApi<{ prompt: SavedPrompt }>(`prompts/${id}`).then((d) => { setPrompt(d.prompt); setBrief(d.prompt.brief); }).catch((e) => setError(e.message));
  }, [id, isNew]);

  async function make() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const saved = (await makerApi<{ prompt: SavedPrompt }>(isNew ? "prompts" : `prompts/${id}`, isNew ? "POST" : "PUT", { brief })).prompt;
      if (isNew) return router.replace(`${home}/${saved.id}?fresh=1`);
      setPrompt(saved);
      setAuto(true);
      setAsking(false);
      window.scrollTo({ top: 0 });
    } catch (e: any) {
      setError(e.message);
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-4">
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <Link href={home} className="font-semibold text-emerald-700 dark:text-emerald-300">← {video ? "AI Video" : "Prompt Maker"}</Link>
        {asking && prompt && <button type="button" className={`${linkClass} min-h-[44px]`} onClick={() => { setBrief(prompt.brief); setAsking(false); }}>Rehne dein</button>}
      </div>
      {error && <div className="my-3"><Problem>{error}</Problem></div>}
      {asking ? (
        <BriefWizard
          steps={promptSteps(brief).filter((s) => !video || s.id !== "use")}
          start={!brief.use ? "use" : brief.use === "video" && !brief.video_kind ? "video_kind" : "idea"}
          brief={brief}
          edit={(change) => setBrief((now) => ({ ...now, ...change }))}
          after={{ video_kind: <ReferenceVideo edit={(change) => setBrief((now) => ({ ...now, ...change }))} open={reference} /> }}
          onDone={() => void make()}
          doneLabel={busy ? "Ban raha hai…" : "Prompt banayein"}
        />
      ) : prompt ? (
        <PromptResult prompt={prompt} onPrompt={setPrompt} auto={auto} onAuto={() => { setAuto(false); window.history.replaceState(null, "", `${home}/${id}`); }} onAnswers={() => { setAsking(true); window.scrollTo({ top: 0 }); }} />
      ) : error ? <Link href={home} className={ghostButton}>Wapas jaayein</Link> : <p className="text-sm">Load ho raha hai…</p>}
    </div>
  );
}
