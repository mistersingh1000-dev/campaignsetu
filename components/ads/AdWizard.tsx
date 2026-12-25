"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  adChecks, adReadiness, adSteps, adTextIdeas, emptyDraft, formatMoney, HEADLINE_MAX, isRestricted, MAX_DAYS, MAX_LOCATIONS, MIN_DAYS, QUESTION_MAX, TEXT_MAX,
  type AdCheck, type AdDraftInput, type AdGoal, type AdLocation, type AdPlatform, type AdStep,
} from "@/lib/ad-maker";
import AdPreview from "./AdPreview";
import { prepareImage } from "./image";
import { api, ghostButton, hintClass, inputClass, primaryButton, Problem, type Ad, type ConnectionInfo } from "./shared";

type Edit = (change: Partial<AdDraftInput>) => void;
type StepProps = { input: AdDraftInput; edit: Edit; info: ConnectionInfo };

const GOALS: { id: AdGoal; title: string; detail: string }[] = [
  { id: "whatsapp", title: "WhatsApp par message", detail: "Customer ad dabata hai aur seedha aapke WhatsApp par baat shuru hoti hai. Dukaan aur service ke liye sabse aasaan." },
  { id: "leads", title: "Lead form", detail: "Customer Facebook ya Instagram par hi naam aur number bharta hai. Lead aapke CRM me aati hai." },
  { id: "engagement", title: "Engagement", detail: "Post par zyada like, comment aur share. Business ki pehchaan badhane ke liye." },
];

const PLATFORMS: { id: AdPlatform; title: string }[] = [{ id: "facebook", title: "Facebook" }, { id: "instagram", title: "Instagram" }];

const chip = (on: boolean) =>
  `min-h-[44px] rounded-xl border px-4 py-2 text-base font-medium ${on ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200" : "border-slate-300 bg-white dark:border-white/20 dark:bg-white/5"}`;

export function Choice({ on, onClick, title, detail }: { on: boolean; onClick: () => void; title: string; detail?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left ${on ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-500/10" : "border-slate-300 bg-white dark:border-white/20 dark:bg-white/5"}`}>
      <span aria-hidden className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-emerald-600" : "border-slate-400"}`}>{on && <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />}</span>
      <span className="min-w-0"><span className="block font-semibold">{title}</span>{detail && <span className={`mt-0.5 block ${hintClass}`}>{detail}</span>}</span>
    </button>
  );
}

function Tick({ on, onChange, children }: { on: boolean; onChange: (on: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-[44px] items-center gap-3 text-base">
      <input type="checkbox" className="h-5 w-5 shrink-0 accent-emerald-600" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

function PageStep({ input, edit, info, refresh }: StepProps & { refresh: () => Promise<void> }) {
  const { connection } = info;
  const page = connection.pages.find((p) => p.id === input.pageId);
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!connection.connected) {
    return (
      <div className="space-y-4">
        <p className={hintClass}>Page chunne ke liye pehle apna Meta ad account jodein. Ye ad draft me save hai, wapas aakar yahin se aage badhein.</p>
        <Link href="/dashboard/ad-maker" className={`${primaryButton} w-full`}>Ad account jodein</Link>
      </div>
    );
  }
  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await work();
      await refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        {connection.pages.map((p) => (
          <Choice key={p.id} on={p.id === input.pageId} onClick={() => edit({ pageId: p.id, whatsappConfirmed: false })} title={p.name} detail={p.instagramUsername ? `Instagram @${p.instagramUsername} juda hua hai` : "Instagram account is Page se juda nahi hai"} />
        ))}
        {connection.pages.length === 0 && <Problem>Koi Page nahi mila. Business settings me system user ko apna Page Full control ke saath dein.</Problem>}
      </div>
      {page && input.goal === "whatsapp" && page.whatsappLinked !== true && (
        <div className="space-y-2 rounded-xl border border-slate-300 p-4 dark:border-white/20">
          <h3 className="font-semibold">WhatsApp number Page se jodein</h3>
          <p className={hintClass}>Facebook Page kholein → Settings → Linked accounts → WhatsApp → apna number daal kar code confirm karein. Ad ke message isi number par aayenge.</p>
          {page.whatsappLinked === null && <Tick on={input.whatsappConfirmed} onChange={(on) => edit({ whatsappConfirmed: on })}>Haan, number juda hua hai</Tick>}
        </div>
      )}
      {page && input.goal === "leads" && (
        <div className="space-y-4">
          {page.leadsInCrm ? <p className="font-medium text-emerald-700 dark:text-emerald-300">Is Page ki leads CRM me aa rahi hain.</p> : (
            <div className="space-y-3 rounded-xl border border-slate-300 p-4 dark:border-white/20">
              <h3 className="font-semibold">Leads CRM me jodein</h3>
              {!info.hasAppSecret && <label className="block text-sm font-medium">App Secret<input className={inputClass} type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} /></label>}
              <button type="button" className={`${primaryButton} w-full`} disabled={busy} onClick={() => void run(() => api("pages", "POST", { pageId: page.id, appSecret: secret }))}>{busy ? "Jod rahe hain…" : "Leads CRM me jodein"}</button>
              <p className={hintClass}>Meta app me Page webhook bhi laga hona chahiye: <Link href="/api-setup#webhook" className="font-semibold text-emerald-700 underline dark:text-emerald-300">guide Part 5</Link>.</p>
            </div>
          )}
          {page.leadTermsAccepted !== true && (
            <p className={hintClass}>Meta ke lead form terms ek baar accept karne hote hain: <a href="https://www.facebook.com/ads/leadgen/tos" target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-700 underline dark:text-emerald-300">terms kholein</a>.</p>
          )}
          <label className="block text-sm font-medium">Privacy policy link<input className={inputClass} type="url" inputMode="url" placeholder="https://aapkiwebsite.com/privacy" value={input.privacyUrl} onChange={(e) => edit({ privacyUrl: e.target.value })} /></label>
          <fieldset>
            <legend className="font-semibold">Form me kya poochein?</legend>
            <p className={hintClass}>Naam aur phone number hamesha poochhte hain. Kam sawal, zyada leads.</p>
            <Tick on={input.askCity} onChange={(on) => edit({ askCity: on })}>Sheher</Tick>
            <Tick on={input.askEmail} onChange={(on) => edit({ askEmail: on })}>Email</Tick>
            <label className="mt-2 block text-sm font-medium">Apna ek sawal (zaroori nahi)<input className={inputClass} maxLength={QUESTION_MAX} placeholder="Aapko kaunsi service chahiye?" value={input.question} onChange={(e) => edit({ question: e.target.value })} /></label>
          </fieldset>
        </div>
      )}
      {error && <Problem>{error}</Problem>}
      <button type="button" className={`${ghostButton} w-full`} disabled={busy} onClick={() => void run(async () => {})}>{busy ? "Check ho raha hai…" : "Meta se dobara check karein"}</button>
    </div>
  );
}

function CreativeStep({ input, edit, image, onImage, pageName }: StepProps & { image: string; onImage: (image: string, width: number, height: number) => void; pageName: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function choose(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const ready = await prepareImage(file);
      onImage(ready.image, ready.width, ready.height);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <label className={`${image ? ghostButton : primaryButton} w-full cursor-pointer focus-within:ring-2 focus-within:ring-emerald-500`}>
        {busy ? "Photo taiyar ho rahi hai…" : image ? "Photo badlein" : "Gallery se photo chunein"}
        <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {error && <Problem>{error}</Problem>}
      {input.goal && (
        <div>
          <p className="text-sm font-medium">Likhne me madad</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {adTextIdeas[input.goal].map((idea) => (
              <button key={idea.label} type="button" className={chip(input.text === idea.text)} onClick={() => edit({ text: idea.text, ...(idea.headline ? { headline: idea.headline } : {}) })}>{idea.label}</button>
            ))}
          </div>
          <p className={`mt-2 ${hintClass}`}>Namuna aapke likhe text ki jagah aa jayega. [ ] me apni jaankari bharein.</p>
        </div>
      )}
      <label className="block text-sm font-medium">Ad ka text<textarea className={inputClass} rows={7} maxLength={TEXT_MAX} value={input.text} onChange={(e) => edit({ text: e.target.value })} /></label>
      {input.goal !== "engagement" && <label className="block text-sm font-medium">Headline ({input.headline.length}/{HEADLINE_MAX})<input className={inputClass} maxLength={HEADLINE_MAX} value={input.headline} onChange={(e) => edit({ headline: e.target.value })} /></label>}
      <div><h3 className="mb-3 font-semibold">Preview</h3><AdPreview input={input} image={image} pageName={pageName} /></div>
    </div>
  );
}

function AudienceStep({ input, edit, info }: StepProps) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<AdLocation[] | null>(null);
  const [error, setError] = useState("");
  const restricted = isRestricted(input.special);
  const connected = info.connection.connected;
  useEffect(() => {
    if (query.trim().length < 2 || !connected) { setFound(null); return; }
    let current = true;
    const timer = setTimeout(() => {
      api<{ locations: AdLocation[] }>(`locations?q=${encodeURIComponent(query.trim())}`)
        .then((d) => { if (current) { setFound(d.locations); setError(""); } })
        .catch((e) => { if (current) setError(e.message); });
    }, 350);
    return () => { current = false; clearTimeout(timer); };
  }, [query, connected]);
  const add = (l: AdLocation) => {
    if (input.locations.length < MAX_LOCATIONS && !input.locations.some((x) => x.key === l.key && x.type === l.type)) edit({ locations: [...input.locations, l.type === "city" ? { ...l, radiusKm: 25 } : l] });
    setQuery("");
  };
  const ages = Array.from({ length: 48 }, (_, i) => i + 18);
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="font-semibold">Kya ad inme se kisi ka hai?</legend>
        <p className={`mb-3 ${hintClass}`}>Meta ye jaanna zaroori maanta hai. Galat batane par ad reject ho sakta hai.</p>
        <div className="flex flex-wrap gap-2">
          {([["none", "Nahi, inme se koi nahi"], ["credit", "Loan ya finance"], ["employment", "Naukri"], ["housing", "Ghar ya property"], ["political", "Politics"]] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={input.special === id} className={chip(input.special === id)} onClick={() => edit({ special: id })}>{label}</button>
          ))}
        </div>
        {input.special === "political" && <div className="mt-3"><Problem>Politics wale ads ke liye Meta ID verification maangta hai. Ye ad seedha Ads Manager se banayein.</Problem></div>}
      </fieldset>
      <div>
        <h3 className="font-semibold">Kis jagah ke log?</h3>
        {connected ? (
          <>
            <label className="mt-2 block text-sm font-medium">Sheher ya state search karein<input className={inputClass} type="search" autoComplete="off" placeholder="Ludhiana" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
            {found && (
              <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-300 dark:divide-white/10 dark:border-white/20">
                {found.length === 0 && <li className="p-3 text-sm">Ye jagah nahi mili. Spelling English me likh kar dekhein.</li>}
                {found.map((l) => <li key={l.type + l.key}><button type="button" className="min-h-[48px] w-full px-4 py-2 text-left" onClick={() => add(l)}><span className="font-medium">{l.name}</span> <span className="text-sm text-slate-600 dark:text-slate-400">{l.type === "region" ? "State" : l.region}</span></button></li>)}
              </ul>
            )}
          </>
        ) : <p className={`mt-1 ${hintClass}`}>Sheher search karne ke liye <Link href="/dashboard/ad-maker" className="font-semibold text-emerald-700 underline dark:text-emerald-300">ad account jodein</Link>.</p>}
        <button type="button" className={`${chip(input.locations.some((l) => l.type === "country"))} mt-3`} onClick={() => edit({ locations: [{ key: "IN", name: "Poora India", type: "country" }] })}>Poora India</button>
        {error && <div className="mt-2"><Problem>{error}</Problem></div>}
        <ul className="mt-3 space-y-2">
          {input.locations.map((l) => (
            <li key={l.type + l.key} className="flex items-center gap-3 rounded-xl border border-slate-300 py-2 pl-4 pr-2 dark:border-white/20">
              <span className="min-w-0 flex-1 truncate font-medium">{l.name}</span>
              {l.type === "city" && (
                <select aria-label={`${l.name} ke aas paas kitne km`} className="min-h-[44px] rounded-lg border border-slate-300 bg-transparent px-2 text-base dark:border-white/20 dark:bg-[#0d1424]" value={l.radiusKm} onChange={(e) => edit({ locations: input.locations.map((x) => (x === l ? { ...x, radiusKm: Number(e.target.value) } : x)) })}>
                  {[17, 25, 40, 60, 80].filter((km) => !restricted || km >= 25).map((km) => <option key={km} value={km}>+{km} km</option>)}
                </select>
              )}
              <button type="button" aria-label={`${l.name} hatayein`} className="grid h-11 w-11 place-items-center text-xl" onClick={() => edit({ locations: input.locations.filter((x) => x !== l) })}>×</button>
            </li>
          ))}
        </ul>
        {input.locations.some((l) => l.type === "country") && input.locations.length > 1 && <p className={`mt-2 ${hintClass}`}>Poora India chuna hua hai, isliye alag sheher ka fark nahi padega.</p>}
      </div>
      {restricted ? <p className={hintClass}>Is tarah ke ad me Meta umar ya gender se logon ko alag karna mana karta hai. Isliye ad 18 se 65+ sabko dikhega.</p> : (
        <>
          <div>
            <h3 className="font-semibold">Umar</h3>
            <div className="mt-1 grid grid-cols-2 gap-3">
              <label className="text-sm font-medium">Se<select className={inputClass} value={input.ageMin} onChange={(e) => { const v = Number(e.target.value); edit({ ageMin: v, ageMax: Math.max(v, input.ageMax) }); }}>{ages.map((a) => <option key={a}>{a}</option>)}</select></label>
              <label className="text-sm font-medium">Tak<select className={inputClass} value={input.ageMax} onChange={(e) => { const v = Number(e.target.value); edit({ ageMax: v, ageMin: Math.min(v, input.ageMin) }); }}>{ages.map((a) => <option key={a} value={a}>{a === 65 ? "65+" : a}</option>)}</select></label>
            </div>
          </div>
          <div>
            <h3 className="font-semibold">Kaun?</h3>
            <div className="mt-2 flex flex-wrap gap-2">{([["all", "Sab"], ["female", "Mahilayein"], ["male", "Purush"]] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={input.gender === id} className={chip(input.gender === id)} onClick={() => edit({ gender: id })}>{label}</button>)}</div>
          </div>
        </>
      )}
    </div>
  );
}

function BudgetStep({ input, edit, info }: StepProps) {
  const currency = info.connection.currency || "INR";
  const minimum = info.connection.minDailyBudget || 0;
  const presets = (currency === "INR" ? [200, 300, 500, 1000] : [5, 10, 20, 50]).filter((n) => n >= minimum);
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold">Roz ka budget</h3>
        <div className="mt-2 grid grid-cols-2 gap-2">{presets.map((n) => <button key={n} type="button" aria-pressed={input.dailyBudget === n} className={chip(input.dailyBudget === n)} onClick={() => edit({ dailyBudget: n })}>{formatMoney(n, currency)}</button>)}</div>
        <label className="mt-3 block text-sm font-medium">Ya apna budget likhein<input className={inputClass} inputMode="numeric" value={input.dailyBudget || ""} onChange={(e) => edit({ dailyBudget: Math.min(100000, Number(e.target.value.replace(/\D/g, ""))) })} /></label>
        {minimum > 0 && <p className={`mt-2 ${hintClass}`}>Is ad account me kam se kam {formatMoney(minimum, currency)} roz.</p>}
      </div>
      <div>
        <h3 className="font-semibold">Kitne din?</h3>
        <div className="mt-2 grid grid-cols-4 gap-2">{[5, 7, 15, 30].map((n) => <button key={n} type="button" aria-pressed={input.days === n} className={chip(input.days === n)} onClick={() => edit({ days: n })}>{n}</button>)}</div>
        <label className="mt-3 block text-sm font-medium">Ya din chunein<select className={inputClass} value={input.days} onChange={(e) => edit({ days: Number(e.target.value) })}>{Array.from({ length: MAX_DAYS - MIN_DAYS + 1 }, (_, i) => i + MIN_DAYS).map((n) => <option key={n} value={n}>{n} din</option>)}</select></label>
      </div>
      <Total input={input} currency={currency} />
    </div>
  );
}

function Total({ input, currency }: { input: AdDraftInput; currency: string }) {
  if (!input.dailyBudget) return null;
  return (
    <div className="rounded-xl bg-slate-100 p-4 dark:bg-white/5">
      <p className="text-sm">{formatMoney(input.dailyBudget, currency)} × {input.days} din</p>
      <p className="text-2xl font-bold tabular-nums">{formatMoney(input.dailyBudget * input.days, currency)}</p>
      <p className={`mt-1 ${hintClass}`}>Tax alag lag sakta hai. Meta kisi din budget se zyada aur kisi din kam kharch karta hai. Paisa aapke ad account se katega, hamari site ye paisa nahi leti.</p>
    </div>
  );
}

export function CheckList<Step extends string>({ checks, go }: { checks: (Omit<AdCheck, "step"> & { step: Step })[]; go?: (step: Step) => void }) {
  return (
    <ul className="dash-card divide-y divide-slate-200 dark:divide-white/10">
      {checks.map((c) => (
        <li key={c.id}>
          <button type="button" disabled={c.ok || !go} onClick={() => go?.(c.step)} className="flex min-h-[52px] w-full items-start gap-3 px-4 py-3 text-left">
            <span aria-hidden className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-sm font-bold ${c.ok ? "bg-emerald-600 text-white" : c.must ? "border-2 border-slate-400" : "border-2 border-amber-400 text-amber-600"}`}>{c.ok ? "✓" : c.must ? "" : "!"}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{c.label}<span className="sr-only">{c.ok ? ": ho gaya" : ": baaki hai"}</span>{!c.must && !c.ok && <span className="font-normal text-slate-600 dark:text-slate-400"> (salaah)</span>}</span>
              {!c.ok && <span className={`block ${hintClass}`}>{c.help}</span>}
            </span>
            {!c.ok && go && <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Theek karein</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function AdWizard({ id }: { id: string }) {
  const router = useRouter();
  const [ad, setAd] = useState<Ad | null>(null);
  const [info, setInfo] = useState<ConnectionInfo | null>(null);
  const [input, setInput] = useState<AdDraftInput>(emptyDraft);
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [step, setStep] = useState<AdStep>("goal");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "failed">("saved");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);
  const latest = useRef({ input: emptyDraft, name: "", image: "" });
  const dirty = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const heading = useRef<HTMLHeadingElement>(null);

  const refresh = useCallback(async () => setInfo(await api<ConnectionInfo>("connection?fresh=1")), []);

  useEffect(() => {
    Promise.all([api<{ ad: Ad; image: string | null }>(`drafts/${id}`), api<ConnectionInfo>("connection")])
      .then(([saved, connection]) => {
        const picture = saved.image ? `data:image/jpeg;base64,${saved.image}` : "";
        latest.current = { input: saved.ad.input, name: saved.ad.name, image: "" };
        setAd(saved.ad);
        setInput(saved.ad.input);
        setName(saved.ad.name);
        setImage(picture);
        setInfo(connection);
        if (saved.ad.status !== "draft") setStep("review");
        else if (saved.ad.input.goal) setStep(adChecks(saved.ad.input, connection.connection).find((c) => c.must && !c.ok)?.step || "review");
      })
      .catch((e) => setError(e.message));
  }, [id]);

  /** Saves run one after another, so an older save can never overwrite a newer one. */
  const save = useCallback(() => {
    clearTimeout(timer.current);
    const next = queue.current.catch(() => {}).then(async () => {
      if (!dirty.current) return;
      dirty.current = false;
      const sent = { ...latest.current };
      setSaveState("saving");
      try {
        await api(`drafts/${id}`, "PUT", { input: sent.input, name: sent.name, ...(sent.image ? { image: sent.image } : {}) });
        if (latest.current.image === sent.image) latest.current.image = "";
        setSaveState(dirty.current ? "saving" : "saved");
      } catch (e) {
        dirty.current = true;
        setSaveState("failed");
        throw e;
      }
    });
    queue.current = next;
    return next;
  }, [id]);

  const changed = useCallback(() => {
    dirty.current = true;
    setSaveState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save().catch(() => {}), 800);
  }, [save]);

  useEffect(() => {
    const leave = () => { if (dirty.current) void save().catch(() => {}); };
    document.addEventListener("visibilitychange", leave);
    return () => { document.removeEventListener("visibilitychange", leave); leave(); };
  }, [save]);

  const edit: Edit = (change) => {
    latest.current.input = { ...latest.current.input, ...change };
    setInput(latest.current.input);
    changed();
  };

  const connection = info?.connection;
  const checks = useMemo(() => (connection ? adChecks(input, connection) : []), [input, connection]);
  const progress = adReadiness(checks);

  if (error && !ad) return <div className="mx-auto max-w-2xl space-y-4 p-4"><Problem>{error}</Problem><Link href="/dashboard/ad-maker" className={ghostButton}>Wapas jaayein</Link></div>;
  if (!ad || !info || !connection) return <p className="p-6 text-sm">Load ho raha hai…</p>;

  const index = adSteps.findIndex((s) => s.id === step);
  const go = (to: AdStep) => {
    setStep(to);
    setError("");
    setConfirming(false);
    void save().catch(() => {});
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => heading.current?.focus());
  };
  const page = connection.pages.find((p) => p.id === input.pageId);
  const currency = connection.currency || "INR";
  const editable = ad.status === "draft";

  async function act(label: string, work: () => Promise<void>) {
    setBusy(label);
    setError("");
    try {
      await work();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  const build = () => act("build", async () => {
    await save();
    setAd((await api<{ ad: Ad }>(`drafts/${id}/publish`, "POST", {})).ad);
    window.scrollTo({ top: 0 });
  });
  const running = (run: boolean) => act("run", async () => {
    setAd((await api<{ ad: Ad }>(`drafts/${id}/running`, "POST", { run })).ad);
    setConfirming(false);
  });

  const title: Record<AdStep, string> = {
    goal: "Naya ad", page: "Kis Page se ad chalega?", creative: "Photo aur text", audience: "Ad kisko dikhe?", budget: "Kitna kharch karna hai?", review: "Aakhri check",
  };

  if (!editable) {
    const started = ad.status === "active";
    return (
      <div className="mx-auto w-full max-w-2xl space-y-5 px-4 pb-16 pt-6">
        <Link href="/dashboard/ad-maker" className="inline-flex min-h-[44px] items-center font-semibold text-emerald-700 dark:text-emerald-300">← Saare ads</Link>
        <h1 className="break-words font-display text-2xl font-bold">{ad.name}</h1>
        {ad.status === "publishing" ? <p className={hintClass}>Ad Meta par ban raha hai. 1-2 minute baad ye page dobara kholein.</p> : (
          <>
            <p className={hintClass}>
              {started ? "Ad chalu hai. Pehle Meta ise review karta hai, aam taur par 24 ghante ke andar. Uske baad logon ko dikhne lagta hai."
                : ad.status === "ready" ? "Ad Meta par ban gaya hai aur abhi ruka hua hai. Start dabane tak koi paisa nahi katega."
                : "Ad ruka hua hai. Isme abhi paisa nahi kat raha."}
            </p>
            {error && <Problem>{error}</Problem>}
            {started ? <button className={`${ghostButton} w-full`} disabled={busy !== ""} onClick={() => void running(false)}>{busy ? "Rok rahe hain…" : "Ad rokein"}</button>
              : confirming ? (
                <div className="dash-card space-y-4 p-4">
                  <h2 className="font-semibold">Start karne par paisa katna shuru hoga</h2>
                  {!ad.startedAt && <Total input={ad.input} currency={currency} />}
                  <div className="flex gap-3">
                    <button className={ghostButton} disabled={busy !== ""} onClick={() => setConfirming(false)}>Abhi nahi</button>
                    <button className={`${primaryButton} flex-1`} disabled={busy !== ""} onClick={() => void running(true)}>{busy ? "Chalu ho raha hai…" : "Haan, ad chalu karein"}</button>
                  </div>
                </div>
              ) : <button className={`${primaryButton} w-full`} onClick={() => setConfirming(true)}>{ad.startedAt ? "Ad dobara chalu karein" : "Ad chalu karein"}</button>}
          </>
        )}
        <AdPreview input={ad.input} image={image} pageName={page?.name || ""} />
        <button className={`${ghostButton} w-full`} disabled={busy !== ""} onClick={() => void act("copy", async () => { const copy = await api<{ ad: Ad }>("drafts", "POST", { copyOf: id }); router.push(`/dashboard/ad-maker/${copy.ad.id}`); })}>Isi jaisa naya ad banayein</button>
        <p className={hintClass}>Bane hue ad ka text ya budget badalna ho to copy banayein, ya <a className="font-semibold text-emerald-700 underline dark:text-emerald-300" href="https://adsmanager.facebook.com" target="_blank" rel="noopener noreferrer">Meta Ads Manager</a> kholein.</p>
      </div>
    );
  }

  const here = checks.filter((c) => c.step === step && !c.ok);
  const stepDone = (s: AdStep) => (s === "review" ? progress.ready : checks.some((c) => c.step === s) && checks.filter((c) => c.step === s && c.must).every((c) => c.ok));
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-32 pt-4">
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <Link href="/dashboard/ad-maker" className="font-semibold text-emerald-700 dark:text-emerald-300">← Saare ads</Link>
        <span role="status" className="text-sm text-slate-600 dark:text-slate-400">{saveState === "saved" ? "Saved" : saveState === "saving" ? "Save ho raha hai…" : "Save nahi hua, internet check karein"}</span>
      </div>
      <nav aria-label="Ad ke steps" className="mt-2">
        <ol className="grid grid-cols-6 gap-1.5">
          {adSteps.map((s) => (
            <li key={s.id}>
              <button type="button" aria-label={`${s.label}${stepDone(s.id) ? ", pura" : ""}`} aria-current={s.id === step ? "step" : undefined} onClick={() => go(s.id)} className="flex min-h-[44px] w-full flex-col justify-center">
                <span className={`block h-2 w-full rounded-full ${stepDone(s.id) ? "bg-emerald-600" : "bg-slate-300 dark:bg-white/20"} ${s.id === step ? "ring-2 ring-emerald-600 ring-offset-2 dark:ring-offset-[#070b14]" : ""}`} />
              </button>
            </li>
          ))}
        </ol>
        <p className="text-sm text-slate-600 dark:text-slate-400">Step {index + 1} / {adSteps.length} · ad {progress.percent}% taiyar</p>
      </nav>

      <h1 ref={heading} tabIndex={-1} className="mb-4 mt-5 font-display text-2xl font-bold outline-none">{title[step]}</h1>

      {step === "goal" && (
        <div className="space-y-7">
          <fieldset>
            <legend className="text-lg font-bold">Ad kahan chalana hai?</legend>
            <p className={`mb-3 ${hintClass}`}>Ek chunein ya dono. Budget wahi rahega, Meta use chuni hui jagah me baantega.</p>
            <div className="grid grid-cols-2 gap-3">
              {PLATFORMS.map(({ id, title }) => {
                const picked = input.platforms || [];
                const on = picked.includes(id);
                return (
                  <button key={id} type="button" aria-pressed={on} className={`${chip(on)} flex min-h-[56px] items-center gap-3 text-left`} onClick={() => edit({ platforms: on ? picked.filter((p) => p !== id) : [...picked, id] })}>
                    <span aria-hidden className={`grid h-5 w-5 shrink-0 place-items-center rounded border-2 text-xs font-bold ${on ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-400"}`}>{on && "✓"}</span>
                    {title}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-3 text-lg font-bold">Ad se kya chahiye?</legend>
            <div className="space-y-3">{GOALS.map((g) => <Choice key={g.id} on={input.goal === g.id} onClick={() => edit({ goal: g.id })} title={g.title} detail={g.detail} />)}</div>
          </fieldset>
        </div>
      )}
      {step === "page" && <PageStep input={input} edit={edit} info={info} refresh={refresh} />}
      {step === "creative" && <CreativeStep input={input} edit={edit} info={info} image={image} pageName={page?.name || ""} onImage={(picture, imageWidth, imageHeight) => { latest.current.image = picture; setImage(picture); edit({ imageWidth, imageHeight }); }} />}
      {step === "audience" && <AudienceStep input={input} edit={edit} info={info} />}
      {step === "budget" && <BudgetStep input={input} edit={edit} info={info} />}
      {step === "review" && (
        <div className="space-y-5">
          {(error || ad.lastError) && <Problem>{error || ad.lastError}</Problem>}
          <CheckList checks={checks} go={go} />
          <label className="block text-sm font-medium">Ad ka naam (sirf aapko dikhega)<input className={inputClass} maxLength={80} value={name} onChange={(e) => { latest.current.name = e.target.value; setName(e.target.value); changed(); }} /></label>
          <Total input={input} currency={currency} />
          <AdPreview input={input} image={image} pageName={page?.name || ""} />
          <div className="space-y-3">
            <p className={hintClass}>Ads Manager me khud banana chahein to text yahan se copy kar lein.</p>
            <button type="button" className={`${ghostButton} w-full`} onClick={() => void navigator.clipboard.writeText([input.text, input.headline].filter(Boolean).join("\n\n")).then(() => setCopied(true)).catch(() => setError("Copy nahi hua. Text ko daba kar copy karein."))}>{copied ? "Copy ho gaya" : "Ad ka text copy karein"}</button>
            <button type="button" className="min-h-[44px] w-full text-sm font-semibold text-red-600 dark:text-red-300" disabled={busy !== ""} onClick={() => void act("delete", async () => { clearTimeout(timer.current); dirty.current = false; await queue.current.catch(() => {}); await api(`drafts/${id}`, "DELETE"); router.push("/dashboard/ad-maker"); })}>Draft delete karein</button>
          </div>
        </div>
      )}

      {step !== "review" && here.length > 0 && input.goal && (
        <div className="mt-6"><h2 className="mb-2 font-semibold">Is step me baaki</h2><CheckList checks={here} /></div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:left-[260px] dark:border-white/10 dark:bg-[#0d1424]">
        <div className="mx-auto flex max-w-2xl gap-3 px-4 py-3">
          {index > 0 && <button type="button" className={ghostButton} onClick={() => go(adSteps[index - 1].id)}>Peeche</button>}
          {step === "review"
            ? <button type="button" className={`${primaryButton} flex-1`} disabled={!progress.ready || busy !== ""} onClick={() => void build()}>{busy === "build" ? "Meta par ban raha hai…" : progress.ready ? "Meta par ad banayein" : `${progress.total - progress.done} kaam baaki`}</button>
            : <button type="button" className={`${primaryButton} flex-1`} disabled={step === "goal" && !(input.goal && input.platforms?.length)} onClick={() => go(adSteps[index + 1].id)}>{step !== "goal" ? "Aage" : !input.platforms?.length ? "Facebook ya Instagram chunein" : !input.goal ? "Maksad chunein" : "Aage"}</button>}
        </div>
      </div>
    </div>
  );
}
