"use client";

import { useState } from "react";
import { choiceClass, ghostButton, hintClass, linkClass, primaryButton } from "@/components/maker/shared";
import { text, type Brief } from "@/lib/maker/brief";
import { PRICES_CHECKED, priceText, suggestVideoTools, USD_INR, VIDEO_TOOLS, type VideoTool } from "@/lib/maker/video-tools";

function ToolCard({ tool, best = false }: { tool: VideoTool; best?: boolean }) {
  const [first, ...more] = tool.plans;
  return (
    <li className={`dash-card p-4 ${best ? "!border-emerald-600 ring-1 ring-emerald-600" : ""}`}>
      {best && <p className="mb-1 text-sm font-semibold text-emerald-700 dark:text-emerald-300">Aapke liye sabse sahi</p>}
      <h3 className="text-lg font-bold">{tool.name}</h3>
      <p className="mt-0.5 text-sm">{tool.about}</p>
      <dl className="mt-3 space-y-1.5 text-sm">
        <div><dt className="inline font-semibold">Free: </dt><dd className="inline">{tool.free || "Free me video nahi banti."}</dd></div>
        <div><dt className="inline font-semibold">Paid: </dt><dd className="inline">{first.plan} {priceText(first)} mahina</dd></div>
      </dl>
      {tool.note && <p className={`mt-2 ${hintClass}`}>{tool.note}</p>}
      {(more.length > 0 || tool.source) && (
        <details className="mt-1 text-sm">
          <summary className={`${linkClass} flex min-h-[44px] cursor-pointer items-center`}>Bade plan dekhein</summary>
          <ul className="space-y-1 pb-2">{more.map((p) => <li key={p.plan}>{p.plan}: {priceText(p)} mahina</li>)}</ul>
          {tool.source && <p className={hintClass}>Is tool ke daam {tool.source} se liye hain, kyunki ye apni site par daam login ke baad dikhata hai.</p>}
        </details>
      )}
      <div className="mt-2 flex gap-3">
        <a href={tool.url} target="_blank" rel="noopener noreferrer" aria-label={`${tool.name} kholein`} className={`${best ? primaryButton : ghostButton} flex flex-1 items-center justify-center`}>Kholein</a>
        <a href={tool.pricing} target="_blank" rel="noopener noreferrer" aria-label={`${tool.name} ke daam`} className={`${ghostButton} !px-4`}>Daam</a>
      </div>
    </li>
  );
}

const PriceNote = () => <p className={hintClass}>Daam {PRICES_CHECKED} ko check kiye the aur badal sakte hain. Dollar ko ₹{USD_INR} maan kar rupaye likhe hain, GST alag lag sakta hai. Account aur payment seedhe us tool ki site par hota hai.</p>;

/** The tools that fit the answers, with the best one first. */
export function SuggestedTools({ brief }: { brief: Brief }) {
  const [all, setAll] = useState(false);
  const fitting = suggestVideoTools(text(brief, "video_kind"), text(brief, "budget"));
  const shown = fitting.slice(0, 3);
  const others = VIDEO_TOOLS.filter((t) => !shown.includes(t));
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-bold">Video yahan banayein</h2>
        <p className={hintClass}>Prompt copy karein, tool kholein, account banayein aur wahan paste karein.</p>
      </div>
      <ul className="space-y-3">{shown.map((t, i) => <ToolCard key={t.id} tool={t} best={i === 0} />)}{all && others.map((t) => <ToolCard key={t.id} tool={t} />)}</ul>
      {!all && <button type="button" className={`${ghostButton} w-full`} onClick={() => setAll(true)}>Baaki {others.length} tools bhi dekhein</button>}
      <PriceNote />
    </section>
  );
}

/** Every tool, for a customer who wants to look around first. */
export function AllTools() {
  const [free, setFree] = useState(false);
  const shown = free ? VIDEO_TOOLS.filter((t) => t.free) : VIDEO_TOOLS;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">{VIDEO_TOOLS.length} AI tools jo video banate hain</h2>
      <div role="radiogroup" aria-label="Tools chunein" className="grid grid-cols-2 gap-2">
        {[false, true].map((v) => <button key={String(v)} type="button" role="radio" aria-checked={free === v} onClick={() => setFree(v)} className={`${choiceClass(free === v)} min-h-[48px] !text-center font-semibold`}>{v ? "Free me try" : "Sabhi tools"}</button>)}
      </div>
      <PriceNote />
      <ul className="space-y-3">{shown.map((t) => <ToolCard key={t.id} tool={t} />)}</ul>
    </section>
  );
}
