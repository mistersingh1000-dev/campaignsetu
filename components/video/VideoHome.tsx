"use client";

import Link from "next/link";
import { SavedPrompts } from "@/components/prompts/PromptHome";
import { choiceClass, hintClass } from "@/components/maker/shared";
import { VIDEO_KINDS } from "@/lib/maker/video-brief";
import { AllTools } from "./VideoTools";

export default function VideoHome() {
  const tile = `${choiceClass(false)} block h-full min-h-[92px] p-3.5 hover:border-emerald-600`;
  return (
    <div className="mx-auto w-full max-w-2xl space-y-8 px-4 pb-24 pt-6">
      <section>
        <h1 className="font-display text-2xl font-bold">Kaisi video banani hai?</h1>
        <p className={`mt-2 ${hintClass}`}>Kuch sawaalon ke jawaab dein. Video ka prompt ban jayega, aur pata chalega ki kis AI tool se, kitne me banegi.</p>
        <ul className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {VIDEO_KINDS.map((k) => (
            <li key={k.id}><Link href={`/dashboard/ai-video/new?kind=${k.id}`} className={tile}><span className="block font-semibold">{k.label}</span><span className={`mt-0.5 block ${hintClass}`}>{k.detail}</span></Link></li>
          ))}
          <li><Link href="/dashboard/ai-video/new?ref=1" className={tile}><span className="block font-semibold">Aisi video chahiye</span><span className={`mt-0.5 block ${hintClass}`}>Reference video dikhayein, AI samajh lega</span></Link></li>
        </ul>
      </section>
      <SavedPrompts video title="Aapki video ke prompt" />
      <AllTools />
    </div>
  );
}
