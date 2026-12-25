"use client";

import { useState } from "react";
import { text } from "@/lib/maker/brief";
import type { MakerProject } from "@/lib/maker/store";
import { checkLive, cleanDomain, domainIdeas, goLiveGuide, HOSTS, readGoLive, REGISTRARS, saveGoLive, type GoLive, type GuideStep, type LiveState } from "@/lib/website/go-live";
import { liveCheckPath } from "@/lib/website/website";
import { choiceClass, ghostButton, hintClass, inputClass, linkClass, primaryButton, Problem } from "@/components/maker/shared";

function Pick({ on, onClick, title, detail, badge }: { on: boolean; onClick: () => void; title: string; detail?: string; badge?: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={`${choiceClass(on)} min-h-[56px] w-full p-3.5`}>
      <span className="flex items-center justify-between gap-2 font-semibold">{title}{badge && <span className="shrink-0 text-sm font-medium text-slate-600 dark:text-slate-400">{badge}</span>}</span>
      {detail && <span className={`mt-0.5 block ${hintClass}`}>{detail}</span>}
    </button>
  );
}

function DomainTool({ project, plan, change }: { project: MakerProject; plan: GoLive; change: (c: Partial<GoLive>) => void }) {
  const ideas = plan.hasDomain === "no" ? domainIdeas(text(project.brief, "name"), text(project.brief, "city")) : [];
  return (
    <div className="space-y-3">
      {ideas.length > 0 && !plan.domain && <div><p className="text-sm font-medium">Ye naam search karke dekhein:</p><ul className="mt-1 flex flex-wrap gap-2">{ideas.map((d) => <li key={d} className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium dark:bg-white/10">{d}</li>)}</ul></div>}
      <label className="block text-sm font-medium">{plan.hasDomain === "no" ? "Kharidne ke baad domain yahan likhein" : "Aapka domain"}
        <input className={inputClass} inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="aapkadomain.in" value={plan.domain} onChange={(e) => change({ domain: e.target.value })} />
      </label>
      {plan.domain && !cleanDomain(plan.domain) && <p className={hintClass}>Domain aise likhein: aapkadomain.in</p>}
    </div>
  );
}

const RESULT: Record<LiveState, string> = {
  live: "",
  no_domain: "Domain abhi kisi hosting se juda nahi dikh raha. Nameserver ya DNS records dobara dekhein. Abhi badle hain to kuch ghante rukein.",
  not_ours: "Domain chal raha hai par ye website wahan nahi mili. Dekhein ki ZIP extract hua hai, index.html seedha public_html me hai, aur SSL chalu hai.",
};

function CheckTool({ project, plan, onLive }: { project: MakerProject; plan: GoLive; onLive: () => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ state: LiveState; address: string } | null>(null);
  const domain = cleanDomain(plan.domain);
  if (!domain) return <p className={hintClass}>Pehle upar wale step me apna domain likhein.</p>;
  return (
    <div className="space-y-3">
      <button type="button" className={`${primaryButton} w-full`} disabled={busy} onClick={async () => {
        setBusy(true);
        setResult(null);
        const found = await checkLive(domain, liveCheckPath(project.id));
        setResult(found);
        setBusy(false);
        if (found.state === "live") onLive();
      }}>{busy ? "Check ho raha hai…" : `${domain} check karein`}</button>
      {result?.state === "live" && <p role="status" className="rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">Aapki website live hai: <a href={result.address} target="_blank" rel="noopener noreferrer" className="underline">{result.address.replace("https://", "")}</a></p>}
      {result && result.state !== "live" && <Problem>{RESULT[result.state]}</Problem>}
    </div>
  );
}

export default function GoLivePanel({ project, onChange, onZip }: { project: MakerProject; onChange: (live: MakerProject["live"]) => void; onZip: () => Promise<void> }) {
  const plan = readGoLive(project.live);
  const change = (c: Partial<GoLive>) => onChange(saveGoLive({ ...plan, ...c }));
  const steps = goLiveGuide(plan);
  const isDone = (s: GuideStep) => plan.done.includes(s.id);
  const next = steps.find((s) => !isDone(s));
  const [opened, setOpened] = useState<string | null>(null);
  const [zipState, setZipState] = useState("");
  const open = opened ?? next?.id;
  const tick = (id: string, on: boolean) => { change({ done: on ? [...new Set([...plan.done, id])] : plan.done.filter((d) => d !== id) }); setOpened(null); };
  // A different company means different clicks, so those steps start again.
  const choose = (c: Partial<GoLive>) => { change({ ...c, done: [] }); setOpened(null); };

  return (
    <div className="space-y-7">
      <section>
        <h2 className="mb-2 text-lg font-bold">Kya aapke paas domain hai?</h2>
        <p className={`mb-3 ${hintClass}`}>Domain website ka naam hota hai, jaise aapkadukaan.in. Hosting wo jagah hai jahan website rakhi jaati hai.</p>
        <div role="radiogroup" aria-label="Kya aapke paas domain hai?" className="grid grid-cols-2 gap-2.5">
          <Pick on={plan.hasDomain === "no"} onClick={() => plan.hasDomain !== "no" && choose({ hasDomain: "no", registrar: plan.registrar === "other" ? "" : plan.registrar })} title="Nahi, lena hai" />
          <Pick on={plan.hasDomain === "yes"} onClick={() => plan.hasDomain !== "yes" && choose({ hasDomain: "yes" })} title="Haan, hai" />
        </div>
      </section>
      {plan.hasDomain && (
        <section>
          <h2 className="mb-2 text-lg font-bold">{plan.hasDomain === "no" ? "Domain kahan se lena hai?" : "Domain kahan se liya tha?"}</h2>
          <div role="radiogroup" aria-label="Domain company" className="grid gap-2.5 sm:grid-cols-2">
            {REGISTRARS.map((r) => <Pick key={r.id} on={plan.registrar === r.id} onClick={() => plan.registrar !== r.id && choose({ registrar: r.id })} title={r.name} detail={plan.hasDomain === "no" ? r.detail : undefined} />)}
            {plan.hasDomain === "yes" && <Pick on={plan.registrar === "other"} onClick={() => plan.registrar !== "other" && choose({ registrar: "other" })} title="Kahin aur se" />}
          </div>
        </section>
      )}
      {plan.registrar && (
        <section>
          <h2 className="mb-2 text-lg font-bold">Hosting kahan leni hai?</h2>
          <div role="radiogroup" aria-label="Hosting" className="grid gap-2.5 sm:grid-cols-2">
            {HOSTS.map((h) => <Pick key={h.id} on={plan.host === h.id} onClick={() => plan.host !== h.id && choose({ host: h.id })} title={h.name} badge={h.price} detail={h.detail} />)}
          </div>
          <p className={`mt-3 ${hintClass}`}>Khareedari seedha us company ki website par hoti hai. Rate badalte rehte hain, wahin dekh kar lein.</p>
        </section>
      )}
      {steps.length > 0 && (
        <section>
          <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="text-lg font-bold">Ab ye steps karein</h2><span className="text-sm text-slate-600 dark:text-slate-400">{steps.filter(isDone).length} / {steps.length} pure</span></div>
          <ol className="space-y-3">
            {steps.map((s, i) => (
              <li key={s.id} className="dash-card overflow-hidden">
                <button type="button" aria-expanded={open === s.id} onClick={() => setOpened(open === s.id ? "" : s.id)} className="flex min-h-[60px] w-full items-center gap-3 p-4 text-left">
                  <span aria-hidden className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${isDone(s) ? "bg-emerald-600 text-white" : "border-2 border-slate-400"}`}>{isDone(s) ? "✓" : i + 1}</span>
                  <span className="min-w-0 flex-1 break-words font-semibold">{s.title}{isDone(s) && <span className="sr-only"> (pura)</span>}</span>
                </button>
                {open === s.id && (
                  <div className="space-y-4 px-4 pb-4">
                    {s.lines.length === 1 ? <p className="text-[15px] leading-relaxed">{s.lines[0]}</p> : <ol className="list-decimal space-y-2 pl-5 text-[15px] leading-relaxed">{s.lines.map((l) => <li key={l} className="break-words">{l}</li>)}</ol>}
                    {s.note && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{s.note}</p>}
                    {s.links && s.links.length > 0 && <ul className="space-y-1">{s.links.map((l) => <li key={l.url + l.label}><a href={l.url} target="_blank" rel="noopener noreferrer" className={`${linkClass} inline-flex min-h-[44px] items-center`}>{l.label} ↗</a></li>)}</ul>}
                    {s.tool === "domain" && <DomainTool project={project} plan={plan} change={change} />}
                    {s.tool === "zip" && <button type="button" className={`${ghostButton} w-full`} disabled={zipState === "busy"} onClick={() => { setZipState("busy"); onZip().then(() => setZipState("done")).catch(() => setZipState("failed")); }}>{zipState === "busy" ? "Taiyaar ho raha hai…" : zipState === "done" ? "Download ho gaya. Dobara karein" : "ZIP download karein"}</button>}
                    {zipState === "failed" && s.tool === "zip" && <Problem>Download nahi hua. Internet check karke dobara karein.</Problem>}
                    {s.tool === "check" ? <CheckTool project={project} plan={plan} onLive={() => tick("live", true)} />
                      : isDone(s) ? <button type="button" className={`${ghostButton} w-full`} onClick={() => tick(s.id, false)}>Ye step dobara karna hai</button>
                      : <button type="button" className={`${primaryButton} w-full`} disabled={s.tool === "domain" && !cleanDomain(plan.domain)} onClick={() => tick(s.id, true)}>Ho gaya</button>}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
