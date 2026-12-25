"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { AiProvider } from "@/lib/maker/ai-providers";
import { makeZip } from "@/lib/maker/zip";
import { checkWebsite, liveCheckFile, liveCheckPath, websiteKind } from "@/lib/website/website";
import AiConnect from "@/components/maker/AiConnect";
import BriefWizard from "@/components/maker/BriefWizard";
import BuildPanel, { BuildProgress } from "@/components/maker/BuildPanel";
import { fileUrl, ghostButton, hintClass, inputClass, linkClass, makerApi, primaryButton, Problem } from "@/components/maker/shared";
import { useMakerProject, type MakerProjectState } from "@/components/maker/useMakerProject";
import GoLivePanel from "./GoLivePanel";
import SitePreview from "./SitePreview";

type Tab = "questions" | "website" | "live";
const TABS: { id: Tab; label: string }[] = [{ id: "questions", label: "1. Sawaal" }, { id: "website", label: "2. Website" }, { id: "live", label: "3. Live karein" }];
const IDEAS = ["Rang badal kar gehra neela karo", "Upar wali heading aur badi karo", "Google reviews ka link lagao: ", "Ye service jodo: "];

const toDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

/** The customer's logo and photos, loaded once each. */
function usePictures(state: MakerProjectState) {
  const { project } = state;
  const [loaded, setLoaded] = useState<Record<string, Blob>>({});
  const [urls, setUrls] = useState<Record<string, string>>({});
  const wanted = useMemo(() => (project?.files || []).filter((f) => f.kind === "logo" || f.kind === "photo"), [project?.files]);
  const fetchAll = useCallback(async () => Object.fromEntries(await Promise.all(wanted.map(async (f) => {
    if (loaded[f.id]) return [f.id, loaded[f.id]] as const;
    const response = await fetch(fileUrl(project!.id, f.id));
    if (!response.ok) throw new Error("Photo load nahi hui.");
    return [f.id, await response.blob()] as const;
  }))), [wanted, loaded, project]);
  const hasCode = state.code.length > 0;
  useEffect(() => {
    if (!hasCode || wanted.every((f) => loaded[f.id])) return;
    let here = true;
    fetchAll().then(async (blobs) => {
      const pairs = await Promise.all(wanted.map(async (f) => [f.path, await toDataUrl(blobs[f.id])] as const));
      if (here) { setLoaded(blobs); setUrls(Object.fromEntries(pairs)); }
    }).catch(() => {});
    return () => { here = false; };
  }, [hasCode, wanted, loaded, fetchAll]);
  return { urls, wanted, fetchAll };
}

function Result({ state, pictures, toLive, rebuild }: { state: MakerProjectState; pictures: Record<string, string>; toLive: () => void; rebuild: () => void }) {
  const project = state.project!;
  const [change, setChange] = useState("");
  const [provider, setProvider] = useState<AiProvider | null>(null);
  const [busy, setBusy] = useState(false);
  const checks = checkWebsite(state.code, project.files, project.brief);
  const wrong = checks.filter((c) => !c.ok);
  return (
    <div className="space-y-7">
      <SitePreview files={state.code} pictures={pictures} />
      <section className="dash-card p-4">
        <h2 className="font-semibold">{wrong.length ? `${wrong.length} cheez theek karni hai` : "Website check me sab theek hai"}</h2>
        <ul className="mt-3 space-y-2.5">
          {checks.map((c) => (
            <li key={c.id} className="flex gap-3">
              <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs font-bold text-white ${c.ok ? "bg-emerald-600" : "bg-red-600"}`}>{c.ok ? "✓" : "!"}</span>
              <span className="min-w-0 break-words"><span className="sr-only">{c.ok ? "Theek: " : "Baaki: "}</span>{c.label}{!c.ok && <span className={`block ${hintClass}`}>{c.fix}</span>}</span>
            </li>
          ))}
        </ul>
        <p className={`mt-3 ${hintClass}`}>Rate, phone number aur likhi hui baatein ek baar khud bhi padh lein.</p>
      </section>
      <button type="button" className={`${primaryButton} w-full`} onClick={toLive}>Website pasand hai, live karein</button>
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Kuch badalna hai?</h2>
        <div className="flex flex-wrap gap-2">{IDEAS.map((idea) => <button key={idea} type="button" className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-white/20 dark:bg-white/5" onClick={() => setChange(idea)}>{idea.replace(/: $/, "")}</button>)}</div>
        <textarea aria-label="Kya badalna hai?" className={inputClass} rows={4} maxLength={3000} placeholder="Jaise: sabse upar wali photo badal kar photo-2 lagao aur neeche timing likho" value={change} onChange={(e) => setChange(e.target.value)} />
        <AiConnect onChange={setProvider} />
        <button type="button" className={`${primaryButton} w-full`} disabled={!provider || change.trim().length < 5} onClick={() => { window.scrollTo({ top: 0 }); void state.build(provider!, change).then((ok) => { if (!ok) window.scrollTo({ top: 0 }); }); }}>Badlaav karein</button>
        {project.canUndo && <button type="button" className={`${ghostButton} w-full`} disabled={busy} onClick={() => { setBusy(true); state.replaceCode({ undo: true }).catch((e) => state.setError(e.message)).finally(() => setBusy(false)); }}>Pichla version wapas layein</button>}
        <button type="button" className={`${linkClass} min-h-[44px] w-full`} onClick={rebuild}>Poori website naye sire se banayein</button>
      </section>
    </div>
  );
}

export default function WebsiteMaker({ id }: { id: string }) {
  const router = useRouter();
  const state = useMakerProject(id);
  const { project, code, written, error } = state;
  const [tab, setTab] = useState<Tab | null>(null);
  const [question, setQuestion] = useState("");
  const [again, setAgain] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { urls, wanted, fetchAll } = usePictures(state);

  if (!project) return <div className="mx-auto max-w-2xl space-y-4 p-4">{error ? <><Problem>{error}</Problem><Link href="/dashboard/website-maker" className={ghostButton}>Wapas jaayein</Link></> : <p className={hintClass}>Load ho raha hai…</p>}</div>;

  const current = tab || (code.length || written !== null ? "website" : "questions");
  const go = (to: Tab) => { setTab(to); window.scrollTo({ top: 0 }); };

  async function downloadZip() {
    const blobs = await fetchAll();
    const text = new TextEncoder();
    const zip = makeZip([
      ...code.map((f) => ({ path: f.path, data: text.encode(f.content) })),
      ...(await Promise.all(wanted.map(async (f) => ({ path: f.path, data: new Uint8Array(await blobs[f.id].arrayBuffer()) })))),
      { path: liveCheckPath(id), data: text.encode(liveCheckFile) },
    ]);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" }));
    link.download = "website.zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-4">
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <Link href="/dashboard/website-maker" className="font-semibold text-emerald-700 dark:text-emerald-300">← Saari websites</Link>
        <span role="status" className="text-sm text-slate-600 dark:text-slate-400">{state.saveState === "saved" ? "Saved" : state.saveState === "saving" ? "Save ho raha hai…" : "Save nahi hua, internet check karein"}</span>
      </div>
      <nav aria-label="Website ke hisse" className="mt-1 grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-white/10">
        {TABS.map((t) => <button key={t.id} type="button" aria-current={current === t.id ? "step" : undefined} disabled={t.id === "live" && code.length === 0} onClick={() => go(t.id)} className={`min-h-[44px] rounded-lg px-1 text-sm font-semibold disabled:opacity-50 ${current === t.id ? "bg-white shadow-sm dark:bg-[#0d1424]" : ""}`}>{t.label}</button>)}
      </nav>

      {current === "questions" && (
        <BriefWizard key={question} steps={websiteKind.steps} start={question} brief={project.brief} edit={(c) => state.edit({ brief: { ...project.brief, ...c } })} project={project} onProject={state.setFiles}
          doneLabel={code.length ? "Ho gaya" : "Website banayein"} onDone={() => { setAgain(code.length > 0); go("website"); }} />
      )}

      {current === "website" && (
        <div className="mt-6 space-y-6">
          {error && <Problem>{error}</Problem>}
          {written !== null ? <BuildProgress written={written} />
            : code.length > 0 && !again ? <Result state={state} pictures={urls} toLive={() => go("live")} rebuild={() => { setAgain(true); window.scrollTo({ top: 0 }); }} />
            : (
              <>
                <div>
                  <h1 className="font-display text-2xl font-bold">{again ? "Website dobara banayein" : `${websiteKind.title(project.brief) || "Aapke business"} ki website banayein`}</h1>
                  {again && <p className={`mt-1 ${hintClass}`}>Abhi wali website pichle version me rahegi. <button type="button" className={`${linkClass} min-h-[44px]`} onClick={() => setAgain(false)}>Abhi wali dekhein</button></p>}
                </div>
                <BuildPanel kind={websiteKind} state={{ ...state, build: (p, c) => { setAgain(false); return state.build(p, c); }, replaceCode: async (b) => { await state.replaceCode(b); setAgain(false); } }} button="Website banayein"
                  onQuestion={(s) => { setQuestion(s); go("questions"); }} />
              </>
            )}
          {written === null && (deleting
            ? <div className="dash-card space-y-3 p-4"><p className="font-semibold">Ye website, iske jawaab aur photos hamesha ke liye hat jayenge.</p><div className="flex gap-3"><button type="button" className={ghostButton} onClick={() => setDeleting(false)}>Rehne dein</button><button type="button" className="min-h-[48px] flex-1 rounded-xl bg-red-600 px-5 font-semibold text-white" onClick={() => void makerApi(`projects/${id}`, "DELETE").then(() => router.push("/dashboard/website-maker")).catch((e) => { state.setError(e.message); setDeleting(false); })}>Haan, delete karein</button></div></div>
            : <button type="button" className="min-h-[44px] w-full text-sm font-semibold text-red-600 dark:text-red-300" onClick={() => setDeleting(true)}>Ye website delete karein</button>)}
        </div>
      )}

      {current === "live" && (
        <div className="mt-6 space-y-6">
          <div><h1 className="font-display text-2xl font-bold">Website live karein</h1><p className={`mt-1 ${hintClass}`}>3 cheezein chunein, phir aapke hisaab se steps ban jayenge.</p></div>
          <GoLivePanel project={project} onChange={(live) => state.edit({ live })} onZip={downloadZip} />
        </div>
      )}
    </div>
  );
}
