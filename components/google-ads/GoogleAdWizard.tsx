"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckList, Choice } from "@/components/ads/AdWizard";
import { api, ghostButton, hintClass, inputClass, primaryButton, Problem } from "@/components/ads/shared";
import {
  AGE_GROUPS, BUSINESS_NAME_MAX, cleanKeyword, CTAS, DESCRIPTION_MAX, emptyGoogleAd, formatMoney, googleChecks, googleIdeas, googleReadiness, googleSteps, INDIA, LIMITS, LONG_HEADLINE_MAX, MAX_DAYS, MAX_KEYWORDS, MAX_LOCATIONS,
  type Avoid, type BusinessType, type GoogleAdInput, type GoogleAdsConnection, type GoogleChannel, type GoogleLocation, type GoogleStep, type Placement, type Sensitive,
} from "@/lib/google-ad-maker";
import GoogleConnect from "./GoogleConnect";
import GooglePreview, { CTA_LABEL } from "./GooglePreview";
import { prepareLogo } from "./logo";
import { CHANNEL, Chip, TickChip, type Conn, type GoogleAd } from "./shared";

type Props = { channel: GoogleChannel; input: GoogleAdInput; edit: (change: Partial<GoogleAdInput>) => void; connection: GoogleAdsConnection };

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

function Question({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="text-lg font-bold">{title}</legend>
      {hint && <p className={`mt-1 ${hintClass}`}>{hint}</p>}
      <div className="mt-3">{children}</div>
    </fieldset>
  );
}

const PLACES: { id: Placement; title: string; detail: string }[] = [
  { id: "in_stream", title: "Video ke beech", detail: "Koi video dekhte waqt, uske pehle ya beech me." },
  { id: "shorts", title: "Shorts", detail: "Shorts scroll karte waqt. Khadi (9:16) video sabse achhi." },
  { id: "in_feed", title: "Search aur home page", detail: "YouTube ki video list me, thumbnail ke saath." },
];

function GoalStep({ channel, input, edit }: Props) {
  if (channel === "search") {
    return (
      <Question title="Ad se kya chahiye?">
        <div className="space-y-3">
          <Choice on={input.goal === "calls"} onClick={() => edit({ goal: "calls" })} title="Phone call" detail="Ad me call button lagta hai. Dukaan aur service ke liye." />
          <Choice on={input.goal === "website"} onClick={() => edit({ goal: "website" })} title="Website par log" detail="Ad dabate hi aapki website khulti hai." />
        </div>
      </Question>
    );
  }
  return (
    <div className="space-y-8">
      <Question title="YouTube par kahan dikhana hai?" hint="Ek ya zyada chunein. Budget wahi rahega.">
        <div className="space-y-3">{PLACES.map((p) => <TickChip key={p.id} on={input.placements.includes(p.id)} onClick={() => edit({ placements: toggle(input.placements, p.id) })} title={p.title} detail={p.detail} />)}</div>
      </Question>
      <Question title="Ad me kaunsa button ho?" hint="Button dabane par aapki website khulegi.">
        <div className="flex flex-wrap gap-2">{CTAS.map((c) => <Chip key={c} on={input.cta === c} onClick={() => edit({ cta: c })}>{CTA_LABEL[c]}</Chip>)}</div>
      </Question>
    </div>
  );
}

const TYPES: Record<BusinessType, string> = { shop: "Dukaan / shop", service: "Repair / service", coaching: "Coaching / class", clinic: "Clinic / doctor", food: "Khana / restaurant", property: "Property", other: "Kuch aur" };

function BusinessStep({ channel, input, edit, logo, onLogo }: Props & { logo: string; onLogo: (logo: string) => void }) {
  const [error, setError] = useState("");
  return (
    <div className="space-y-8">
      <Question title="Aapka kaam kya hai?">
        <div className="flex flex-wrap gap-2">{(Object.keys(TYPES) as BusinessType[]).map((t) => <Chip key={t} on={input.businessType === t} onClick={() => edit({ businessType: t })}>{TYPES[t]}</Chip>)}</div>
      </Question>
      <div className="space-y-4">
        <label className="block text-sm font-medium">Kya bechte ya karte hain? (English me)<input className={inputClass} maxLength={40} placeholder="AC repair" value={input.product} onChange={(e) => edit({ product: e.target.value })} /></label>
        <label className="block text-sm font-medium">Business ka naam<input className={inputClass} maxLength={BUSINESS_NAME_MAX} placeholder="Sharma Services" value={input.businessName} onChange={(e) => edit({ businessName: e.target.value })} /></label>
        <label className="block text-sm font-medium">Sheher<input className={inputClass} maxLength={40} placeholder="Ludhiana" value={input.city} onChange={(e) => edit({ city: e.target.value })} /></label>
        <label className="block text-sm font-medium">Website ka link<input className={inputClass} type="url" inputMode="url" autoCapitalize="none" placeholder="https://aapkiwebsite.com" value={input.website} onChange={(e) => edit({ website: e.target.value })} /></label>
        {channel === "search" && <label className="block text-sm font-medium">Phone number{input.goal !== "calls" && " (zaroori nahi)"}<input className={inputClass} type="tel" autoComplete="tel" placeholder="98XXXXXXXX" value={input.phone} onChange={(e) => edit({ phone: e.target.value })} /></label>}
      </div>
      {channel === "youtube" && (
        <Question title="Logo">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo && <img src={logo} alt="Aapka logo" className="h-16 w-16 rounded-full border border-slate-300 object-cover" />}
            <label className={`${logo ? ghostButton : primaryButton} flex-1 cursor-pointer focus-within:ring-2 focus-within:ring-emerald-500`}>
              {logo ? "Logo badlein" : "Gallery se logo chunein"}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) prepareLogo(file).then((ready) => { setError(""); onLogo(ready); }).catch((x) => setError(x.message));
              }} />
            </label>
          </div>
          {error && <div className="mt-3"><Problem>{error}</Problem></div>}
        </Question>
      )}
    </div>
  );
}

/** Tap a ready line or write your own. Chosen lines stay on top. */
function LinePicker({ label, chosen, ideas, max, maxLength, onChange, clean = (v) => v.replace(/\s+/g, " ").trim(), placeholder }: {
  label: string; chosen: string[]; ideas: string[]; max: number; maxLength: number; onChange: (lines: string[]) => void; clean?: (value: string) => string; placeholder: string;
}) {
  const [own, setOwn] = useState("");
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const rest = ideas.filter((i) => !chosen.some((c) => same(c, i)));
  const full = chosen.length >= max;
  const add = () => {
    const value = clean(own);
    if (value && !full && !chosen.some((c) => same(c, value))) onChange([...chosen, value]);
    setOwn("");
  };
  return (
    <div className="space-y-2">
      {[...chosen, ...rest].map((text) => <TickChip key={text} on={chosen.includes(text)} disabled={full && !chosen.includes(text)} onClick={() => onChange(toggle(chosen, text))} title={text} />)}
      <form className="flex items-end gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <label className="block min-w-0 flex-1 text-sm font-medium">{label} ({own.length}/{maxLength})<input className={inputClass} maxLength={maxLength} disabled={full} placeholder={placeholder} value={own} onChange={(e) => setOwn(e.target.value)} /></label>
        <button className={ghostButton} disabled={full || !own.trim()}>Jodein</button>
      </form>
      <p className={hintClass}>{chosen.length} chune hue{full ? ", isse zyada nahi jod sakte" : ""}</p>
    </div>
  );
}

const NEED_PRODUCT = "Pichhle step me likhein ki aap kya bechte hain, to tayyar lines yahan aa jayengi.";

function KeywordStep({ channel, input, edit }: Props) {
  const ideas = googleIdeas(channel, input).keywords;
  const avoid: { id: Avoid; title: string; detail: string }[] = [
    { id: "jobs", title: "Naukri dhundhne wale", detail: "job, vacancy, salary" },
    { id: "free", title: "Free dhundhne wale", detail: "free, muft" },
    { id: "learn", title: "Seekhne wale", detail: "course, training, how to" },
  ];
  return (
    <div className="space-y-8">
      <Question title="Log Google par kya likhein to ad dikhe?" hint={ideas.length ? "Jo aapke kaam se milte hain un par tap karein." : NEED_PRODUCT}>
        <LinePicker label="Apna shabd likhein" placeholder="split ac repair" chosen={input.keywords} ideas={ideas} max={MAX_KEYWORDS} maxLength={80} clean={cleanKeyword} onChange={(keywords) => edit({ keywords })} />
      </Question>
      <Question title="Kin logon ko ad nahi dikhana?" hint="Zaroori nahi. Isse bekaar click ka paisa bachta hai.">
        <div className="space-y-3">{avoid.map((a) => <TickChip key={a.id} on={input.avoid.includes(a.id)} onClick={() => edit({ avoid: toggle(input.avoid, a.id) })} title={a.title} detail={a.detail} />)}</div>
      </Question>
    </div>
  );
}

function VideoStep({ input, edit }: Props) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      setBusy(true);
      setError("");
      api<{ id: string; title: string }>(`google/video?url=${encodeURIComponent(link)}`).then((v) => { edit({ videoId: v.id, videoTitle: v.title }); setLink(""); }).catch((x) => setError(x.message)).finally(() => setBusy(false));
    }}>
      {input.videoId && (
        <div className="overflow-hidden rounded-xl border border-emerald-600">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`https://i.ytimg.com/vi/${input.videoId}/hqdefault.jpg`} alt="" className="aspect-video w-full bg-slate-900 object-cover" />
          <p className="break-words p-3 font-medium">{input.videoTitle || input.videoId}</p>
        </div>
      )}
      <label className="block text-sm font-medium">{input.videoId ? "Dusri video ka link" : "YouTube video ka link"}<input className={inputClass} type="url" inputMode="url" autoCapitalize="none" required placeholder="https://youtu.be/…" value={link} onChange={(e) => setLink(e.target.value)} /></label>
      <button className={`${input.videoId ? ghostButton : primaryButton} w-full`} disabled={busy || !link.trim()}>{busy ? "Video dekh rahe hain…" : "Video jodein"}</button>
      {error && <Problem>{error}</Problem>}
      <ul className={`list-disc space-y-1 pl-5 ${hintClass}`}>
        <li>Video pehle apne YouTube channel par upload karein, phir Share → Copy link.</li>
        <li>Visibility Public ya Unlisted rakhein. Private video ka ad nahi banta.</li>
        <li>Pehle 5 second me business ka naam aur offer dikhayein.</li>
      </ul>
    </form>
  );
}

function TextStep({ channel, input, edit, logo }: Props & { logo: string }) {
  const ideas = googleIdeas(channel, input);
  const limit = LIMITS[channel];
  return (
    <div className="space-y-8">
      <Question title={`Headline chunein (kam se kam ${limit.minHeadlines})`} hint={input.product.trim() ? "Sirf wahi lines chunein jo aapke business ke liye sach hain." : NEED_PRODUCT}>
        <LinePicker label="Apni headline likhein" placeholder="Same day AC repair" chosen={input.headlines} ideas={ideas.headlines} max={limit.maxHeadlines} maxLength={limit.headline} onChange={(headlines) => edit({ headlines })} />
      </Question>
      {channel === "youtube" && (
        <Question title="Lambi headline" hint="Kuch jagah YouTube chhoti ki jagah ye line dikhata hai.">
          <div className="space-y-2">{ideas.longHeadlines.slice(0, 3).map((t) => <Choice key={t} on={input.longHeadline === t} onClick={() => edit({ longHeadline: t })} title={t} />)}</div>
          <label className="mt-3 block text-sm font-medium">Ya khud likhein ({input.longHeadline.length}/{LONG_HEADLINE_MAX})<textarea className={inputClass} rows={2} maxLength={LONG_HEADLINE_MAX} value={input.longHeadline} onChange={(e) => edit({ longHeadline: e.target.value.replace(/\n/g, " ") })} /></label>
        </Question>
      )}
      <Question title={`Description chunein (kam se kam ${limit.minDescriptions})`}>
        <LinePicker label="Apni line likhein" placeholder="Rate pehle, kaam baad me" chosen={input.descriptions} ideas={ideas.descriptions} max={limit.maxDescriptions} maxLength={DESCRIPTION_MAX} onChange={(descriptions) => edit({ descriptions })} />
      </Question>
      <div><h2 className="mb-3 text-lg font-bold">Preview</h2><GooglePreview channel={channel} input={input} logo={logo} /></div>
    </div>
  );
}

const AGE_LABEL: Record<string, string> = { "18_24": "18-24", "25_34": "25-34", "35_44": "35-44", "45_54": "45-54", "55_64": "55-64", "65_UP": "65+" };
const SENSITIVE: [Sensitive, string][] = [["none", "Nahi, inme se koi nahi"], ["finance", "Loan ya finance"], ["health", "Dawai ya ilaaj"], ["political", "Politics"]];

function AudienceStep({ channel, input, edit, connection }: Props) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<GoogleLocation[] | null>(null);
  const [error, setError] = useState("");
  const { signedIn } = connection;
  useEffect(() => {
    if (query.trim().length < 2 || !signedIn) { setFound(null); return; }
    let current = true;
    const timer = setTimeout(() => {
      api<{ locations: GoogleLocation[] }>(`google/locations?q=${encodeURIComponent(query.trim())}`)
        .then((d) => { if (current) { setFound(d.locations); setError(""); } })
        .catch((e) => { if (current) setError(e.message); });
    }, 350);
    return () => { current = false; clearTimeout(timer); };
  }, [query, signedIn]);
  const india = input.locations.some((l) => l.id === INDIA.id);
  const add = (l: GoogleLocation) => {
    const others = input.locations.filter((x) => x.id !== INDIA.id && x.id !== l.id);
    if (others.length < MAX_LOCATIONS) edit({ locations: [...others, l] });
    setQuery("");
  };
  return (
    <div className="space-y-8">
      <Question title="Kya ad inme se kisi ka hai?" hint="Google in ads par alag rules lagata hai.">
        <div className="flex flex-wrap gap-2">{SENSITIVE.map(([id, label]) => <Chip key={id} on={input.sensitive === id} onClick={() => edit({ sensitive: id })}>{label}</Chip>)}</div>
      </Question>
      <Question title="Kis jagah ke log?">
        <Chip on={india} onClick={() => edit({ locations: india ? [] : [INDIA] })}>Poora India</Chip>
        {signedIn ? <label className="mt-4 block text-sm font-medium">Ya sheher, state, pin code search karein<input className={inputClass} type="search" autoComplete="off" placeholder="Ludhiana" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          : <p className={`mt-3 ${hintClass}`}>Sheher chunne ke liye Google Ads account jodein.</p>}
        {found && (
          <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-300 dark:divide-white/10 dark:border-white/20">
            {found.length === 0 && <li className="p-3 text-sm">Ye jagah nahi mili. Spelling English me likh kar dekhein.</li>}
            {found.map((l) => <li key={l.id}><button type="button" className="min-h-[48px] w-full px-4 py-2 text-left" onClick={() => add(l)}><span className="font-medium">{l.name}</span> <span className="text-sm text-slate-600 dark:text-slate-400">{l.detail}</span></button></li>)}
          </ul>
        )}
        {error && <div className="mt-2"><Problem>{error}</Problem></div>}
        <ul className="mt-3 space-y-2">
          {input.locations.filter((l) => l.id !== INDIA.id).map((l) => (
            <li key={l.id} className="flex items-center gap-3 rounded-xl border border-slate-300 py-1 pl-4 pr-1 dark:border-white/20">
              <span className="min-w-0 flex-1 truncate font-medium">{l.name} <span className="text-sm font-normal text-slate-600 dark:text-slate-400">{l.detail}</span></span>
              <button type="button" aria-label={`${l.name} hatayein`} className="grid h-11 w-11 place-items-center text-xl" onClick={() => edit({ locations: input.locations.filter((x) => x.id !== l.id) })}>×</button>
            </li>
          ))}
        </ul>
      </Question>
      {channel === "youtube" && (
        <Question title="Kis umar ke log?" hint="Kuch na chunein to sab umar ke logon ko dikhega.">
          <div className="flex flex-wrap gap-2">
            <Chip on={input.ages.length === 0} onClick={() => edit({ ages: [] })}>Sab</Chip>
            {AGE_GROUPS.map((a) => <Chip key={a} on={input.ages.includes(a)} onClick={() => edit({ ages: toggle(input.ages, a) })}>{AGE_LABEL[a]}</Chip>)}
          </div>
        </Question>
      )}
    </div>
  );
}

function Total({ input, currency }: { input: GoogleAdInput; currency: string }) {
  if (!input.dailyBudget) return null;
  return (
    <div className="rounded-xl bg-slate-100 p-4 dark:bg-white/5">
      <p className="text-sm">{formatMoney(input.dailyBudget, currency)} × {input.days} din</p>
      <p className="text-2xl font-bold tabular-nums">{formatMoney(input.dailyBudget * input.days, currency)}</p>
      <p className={`mt-1 ${hintClass}`}>Tax alag lag sakta hai. Google kisi din budget se zyada aur kisi din kam kharch karta hai. Paisa aapke Google Ads account se katega, hamari site ye paisa nahi leti.</p>
    </div>
  );
}

function BudgetStep({ channel, input, edit, connection }: Props) {
  const currency = connection.account?.currency || "INR";
  const minimum = (channel === "youtube" && connection.youtubeMinimum) || 0;
  const presets = (currency === "INR" ? [200, 300, 500, 1000, 2000] : [5, 10, 20, 50]).filter((n) => n >= minimum).slice(0, 4);
  return (
    <div className="space-y-8">
      <Question title="Roz ka budget" hint={minimum ? `YouTube ad me kam se kam ${formatMoney(minimum, currency)} roz.` : undefined}>
        <div className="grid grid-cols-2 gap-2">{presets.map((n) => <Chip key={n} on={input.dailyBudget === n} onClick={() => edit({ dailyBudget: n })}>{formatMoney(n, currency)}</Chip>)}</div>
        <label className="mt-3 block text-sm font-medium">Ya apna budget likhein<input className={inputClass} inputMode="numeric" value={input.dailyBudget || ""} onChange={(e) => edit({ dailyBudget: Math.min(100000, Number(e.target.value.replace(/\D/g, ""))) })} /></label>
      </Question>
      <Question title="Kitne din?" hint="Jis din start karenge wo pehla din gina jayega.">
        <div className="grid grid-cols-4 gap-2">{[7, 10, 15, 30].map((n) => <Chip key={n} on={input.days === n} onClick={() => edit({ days: n })}>{n}</Chip>)}</div>
        <label className="mt-3 block text-sm font-medium">Ya din chunein<select className={inputClass} value={input.days} onChange={(e) => edit({ days: Number(e.target.value) })}>{Array.from({ length: MAX_DAYS }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} din</option>)}</select></label>
      </Question>
      <Total input={input} currency={currency} />
    </div>
  );
}

const showDate = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });

export default function GoogleAdWizard({ channel, id }: { channel: GoogleChannel; id: string }) {
  const router = useRouter();
  const { path, name: place } = CHANNEL[channel];
  const steps = googleSteps(channel);
  const [ad, setAd] = useState<GoogleAd | null>(null);
  const [connection, setConnection] = useState<GoogleAdsConnection | null>(null);
  const [input, setInput] = useState<GoogleAdInput>(emptyGoogleAd);
  const [name, setName] = useState("");
  const [logo, setLogo] = useState("");
  const [step, setStep] = useState<GoogleStep>("goal");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "failed">("saved");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const latest = useRef({ input: emptyGoogleAd, name: "", logo: "" });
  const dirty = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    Promise.all([api<{ ad: GoogleAd; logo: string | null }>(`google/drafts/${id}`), api<Conn>("google/connection")])
      .then(([saved, c]) => {
        // An ad opened under the other menu goes to its own page.
        if (saved.ad.channel !== channel) return router.replace(`${CHANNEL[saved.ad.channel].path}/${id}`);
        latest.current = { input: saved.ad.input, name: saved.ad.name, logo: "" };
        setAd(saved.ad);
        setInput(saved.ad.input);
        setName(saved.ad.name);
        setLogo(saved.logo ? `data:image/jpeg;base64,${saved.logo}` : "");
        setConnection(c.connection);
        const checks = googleChecks(channel, saved.ad.input, c.connection);
        // Signing in is asked on every step, so it must not hold the customer on "Business".
        if (saved.ad.status !== "draft") setStep("review");
        else if (checks.some((k) => k.step === "goal" && k.ok)) setStep(checks.find((k) => k.must && !k.ok && k.id !== "account")?.step || "review");
      })
      .catch((e) => setError(e.message));
  }, [id, channel, router]);

  /** Saves run one after another, so an older save can never overwrite a newer one. */
  const save = useCallback(() => {
    clearTimeout(timer.current);
    const next = queue.current.catch(() => {}).then(async () => {
      if (!dirty.current) return;
      dirty.current = false;
      const sent = { ...latest.current };
      setSaveState("saving");
      try {
        await api(`google/drafts/${id}`, "PUT", { input: sent.input, name: sent.name, ...(sent.logo ? { logo: sent.logo } : {}) });
        if (latest.current.logo === sent.logo) latest.current.logo = "";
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

  const edit = (change: Partial<GoogleAdInput>) => {
    latest.current.input = { ...latest.current.input, ...change };
    setInput(latest.current.input);
    changed();
  };

  const checks = useMemo(() => (connection ? googleChecks(channel, input, connection) : []), [channel, input, connection]);
  const progress = googleReadiness(checks);

  if (error && !ad) return <div className="mx-auto max-w-2xl space-y-4 p-4"><Problem>{error}</Problem><Link href={path} className={ghostButton}>Wapas jaayein</Link></div>;
  if (!ad || !connection) return <p className="p-6 text-sm">Load ho raha hai…</p>;

  const index = steps.findIndex((s) => s.id === step);
  const currency = connection.account?.currency || "INR";
  const go = (to: GoogleStep) => {
    setStep(to);
    setError("");
    void save().catch(() => {});
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  };

  async function act(label: string, work: () => Promise<void>) {
    setBusy(label);
    setError("");
    try {
      await work();
    } catch (e: any) {
      setError(e.message);
      window.scrollTo({ top: 0 });
    } finally {
      setBusy("");
    }
  }
  const running = (run: boolean) => act("run", async () => {
    setAd((await api<{ ad: GoogleAd }>(`google/drafts/${id}/running`, "POST", { run })).ad);
    setConfirming(false);
  });

  if (ad.status !== "draft") {
    const active = ad.status === "active";
    return (
      <div className="mx-auto w-full max-w-2xl space-y-5 px-4 pb-16 pt-6">
        <Link href={path} className="inline-flex min-h-[44px] items-center font-semibold text-emerald-700 dark:text-emerald-300">← Saare ads</Link>
        <h1 className="break-words font-display text-2xl font-bold">{ad.name}</h1>
        {ad.status === "publishing" ? <p className={hintClass}>Ad Google par ban raha hai. 1-2 minute baad ye page dobara kholein.</p> : (
          <>
            <p className={hintClass}>
              {active ? `Ad chalu hai${ad.endsOn ? ` aur ${showDate(ad.endsOn)} tak chalega` : ""}. Pehle Google ise review karta hai, aam taur par 1 din me. Uske baad logon ko dikhne lagta hai.`
                : ad.status === "ready" ? "Ad aapke Google Ads account me ban gaya hai aur abhi ruka hua hai. Start dabane tak koi paisa nahi katega."
                : "Ad ruka hua hai. Isme abhi paisa nahi kat raha."}
            </p>
            {error && <Problem>{error}</Problem>}
            {active ? <button className={`${ghostButton} w-full`} disabled={busy !== ""} onClick={() => void running(false)}>{busy ? "Rok rahe hain…" : "Ad rokein"}</button>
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
        <GooglePreview channel={channel} input={ad.input} logo={logo} />
        <button className={`${ghostButton} w-full`} disabled={busy !== ""} onClick={() => void act("copy", async () => { const copy = await api<{ ad: GoogleAd }>("google/drafts", "POST", { channel, copyOf: id }); router.push(`${path}/${copy.ad.id}`); })}>Isi jaisa naya ad banayein</button>
        <p className={hintClass}>Bane hue ad ka text ya budget badalna ho to copy banayein, ya <a className="font-semibold text-emerald-700 underline dark:text-emerald-300" href="https://ads.google.com" target="_blank" rel="noopener noreferrer">Google Ads</a> kholein.</p>
      </div>
    );
  }

  const props: Props = { channel, input, edit, connection };
  const stepDone = (s: GoogleStep) => (s === "review" ? progress.ready : checks.filter((c) => c.step === s && c.must).every((c) => c.ok));
  const here = checks.filter((c) => c.step === step && !c.ok);
  const title: Record<GoogleStep, string> = {
    goal: `Naya ${place} ad`, business: "Aapka business", media: channel === "search" ? "Search ke shabd" : "Aapki video", text: "Ad ka text", audience: "Ad kisko dikhe?", budget: "Kitna kharch karna hai?", review: "Aakhri check",
  };
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-32 pt-4">
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <Link href={path} className="font-semibold text-emerald-700 dark:text-emerald-300">← Saare ads</Link>
        <span role="status" className="text-sm text-slate-600 dark:text-slate-400">{saveState === "saved" ? "Saved" : saveState === "saving" ? "Save ho raha hai…" : "Save nahi hua, internet check karein"}</span>
      </div>
      <nav aria-label="Ad ke steps" className="mt-2">
        <ol className="grid grid-cols-7 gap-1.5">
          {steps.map((s) => (
            <li key={s.id}>
              <button type="button" aria-label={`${s.label}${stepDone(s.id) ? ", pura" : ""}`} aria-current={s.id === step ? "step" : undefined} onClick={() => go(s.id)} className="flex min-h-[44px] w-full flex-col justify-center">
                <span className={`block h-2 w-full rounded-full ${stepDone(s.id) ? "bg-emerald-600" : "bg-slate-300 dark:bg-white/20"} ${s.id === step ? "ring-2 ring-emerald-600 ring-offset-2 dark:ring-offset-[#070b14]" : ""}`} />
              </button>
            </li>
          ))}
        </ol>
        <p className="text-sm text-slate-600 dark:text-slate-400">Step {index + 1} / {steps.length} · ad {progress.percent}% taiyar</p>
      </nav>

      <h1 ref={heading} tabIndex={-1} className="mb-5 mt-5 font-display text-2xl font-bold outline-none">{title[step]}</h1>

      {step === "goal" && <GoalStep {...props} />}
      {step === "business" && <BusinessStep {...props} logo={logo} onLogo={(ready) => { latest.current.logo = ready; setLogo(ready); edit({ hasLogo: true }); }} />}
      {step === "media" && (channel === "search" ? <KeywordStep {...props} /> : <VideoStep {...props} />)}
      {step === "text" && <TextStep {...props} logo={logo} />}
      {step === "audience" && <AudienceStep {...props} />}
      {step === "budget" && <BudgetStep {...props} />}
      {step === "review" && (
        <div className="space-y-5">
          {(error || ad.lastError) && <Problem>{error || ad.lastError}</Problem>}
          <CheckList checks={checks} go={go} />
          <label className="block text-sm font-medium">Ad ka naam (sirf aapko dikhega)<input className={inputClass} maxLength={80} value={name} onChange={(e) => { latest.current.name = e.target.value; setName(e.target.value); changed(); }} /></label>
          <Total input={input} currency={currency} />
          <GooglePreview channel={channel} input={input} logo={logo} />
          <button type="button" className="min-h-[44px] w-full text-sm font-semibold text-red-600 dark:text-red-300" disabled={busy !== ""} onClick={() => void act("delete", async () => { clearTimeout(timer.current); dirty.current = false; await queue.current.catch(() => {}); await api(`google/drafts/${id}`, "DELETE"); router.push(path); })}>Draft delete karein</button>
        </div>
      )}
      {(step === "business" || step === "audience" || step === "review") && !connection.account && (
        <div className="mt-8"><GoogleConnect connection={connection} next={`${path}/${id}`} onChange={setConnection} /></div>
      )}
      {step !== "review" && step !== "goal" && here.length > 0 && (
        <div className="mt-8"><h2 className="mb-2 font-semibold">Is step me baaki</h2><CheckList checks={here} /></div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:left-[260px] dark:border-white/10 dark:bg-[#0d1424]">
        <div className="mx-auto flex max-w-2xl gap-3 px-4 py-3">
          {index > 0 && <button type="button" className={ghostButton} onClick={() => go(steps[index - 1].id)}>Peeche</button>}
          {step === "review"
            ? <button type="button" className={`${primaryButton} flex-1`} disabled={!progress.ready || busy !== ""} onClick={() => void act("build", async () => { await save(); setAd((await api<{ ad: GoogleAd }>(`google/drafts/${id}/publish`, "POST", {})).ad); window.scrollTo({ top: 0 }); })}>{busy === "build" ? "Google par ban raha hai…" : progress.ready ? "Google par ad banayein" : `${progress.total - progress.done} kaam baaki`}</button>
            : <button type="button" className={`${primaryButton} flex-1`} disabled={step === "goal" && !stepDone("goal")} onClick={() => go(steps[index + 1].id)}>Aage</button>}
        </div>
      </div>
    </div>
  );
}
