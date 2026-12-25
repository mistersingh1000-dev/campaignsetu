"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ghostButton, hintClass, inputClass, primaryButton, Problem } from "@/components/ads/shared";
import {
  categoryIdeas, DAYS, DESCRIPTION_MAX, descriptionIdeas, emptyListing, listingChecks, listingProgress, listingSteps, mapsPinUrl, NAME_MAX,
  type ListingCheck, type ListingInput, type ListingKind, type ListingStatus, type ListingStep,
} from "@/lib/maps-listing";
import { listingApi, type Listing } from "./api";
import PublishStep from "./PublishStep";

type StepProps = { input: ListingInput; edit: (change: Partial<ListingInput>) => void };

const KINDS: { id: ListingKind; title: string; detail: string }[] = [
  { id: "shop", title: "Customer hamare paas aate hain", detail: "Dukaan, office, clinic, restaurant. Address Google Maps par dikhega." },
  { id: "visit", title: "Hum customer ke paas jaate hain", detail: "Electrician, plumber, ghar se kaam. Address chhupa rahega, sirf ilaaka dikhega." },
  { id: "both", title: "Dono", detail: "Dukaan bhi hai aur ghar jaakar service ya delivery bhi." },
];

const TITLES: Record<ListingStep, string> = {
  kind: "Aapka business kaise chalta hai?", name: "Business ka naam kya hai?", address: "Business kahan hai?",
  contact: "Phone aur khulne ka time", about: "Business ke baare me", review: "Google par daalein",
};

const tone = (on: boolean) => (on ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100" : "border-slate-300 bg-white dark:border-white/20 dark:bg-white/5");
const chip = (on: boolean) => `min-h-[44px] rounded-xl border px-3.5 py-2 text-base font-medium ${tone(on)}`;

function Field({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (value: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return <label className="block text-sm font-medium">{label}<input {...rest} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} /></label>;
}

function KindStep({ input, edit }: StepProps) {
  return (
    <div className="space-y-3">
      {KINDS.map((k) => (
        <button key={k.id} type="button" aria-pressed={input.kind === k.id} onClick={() => edit({ kind: k.id })} className={`block w-full rounded-xl border p-4 text-left ${tone(input.kind === k.id)}`}>
          <span className="block font-semibold">{k.title}</span>
          <span className={`mt-0.5 block ${hintClass}`}>{k.detail}</span>
        </button>
      ))}
    </div>
  );
}

function NameStep({ input, edit }: StepProps) {
  return (
    <div className="space-y-5">
      <Field label="Naam, jaisa board par likha hai" autoComplete="organization" maxLength={NAME_MAX} placeholder="Sharma Traders" value={input.name} onChange={(name) => edit({ name })} />
      <div>
        <p className="text-sm font-medium">Ye business kya hai?</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {categoryIdeas.map((c) => <button key={c} type="button" aria-pressed={input.category === c} className={chip(input.category === c)} onClick={() => edit({ category: c })}>{c}</button>)}
        </div>
      </div>
      <Field label="Ya khud likhein (English me)" maxLength={80} placeholder="Shoe store" value={input.category} onChange={(category) => edit({ category })} />
    </div>
  );
}

const LOCATION_ERRORS: Record<number, string> = {
  1: "Location ki permission band hai. Browser ki site settings me Location allow karein, phir dobara dabayein.",
  2: "Location nahi mili. Phone ka GPS on karein aur dobara dabayein.",
  3: "Location aane me der lag rahi hai. Khuli jagah par jaakar dobara dabayein.",
};

function AddressStep({ input, edit }: StepProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const pin = mapsPinUrl(input);
  function locate() {
    setError("");
    if (!navigator.geolocation) return setError("Is browser me location nahi milti. Ye zaroori nahi hai, aage badh sakte hain.");
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setBusy(false); setAccuracy(Math.round(coords.accuracy)); edit({ lat: coords.latitude, lng: coords.longitude }); },
      (e) => { setBusy(false); setError(LOCATION_ERRORS[e.code] || LOCATION_ERRORS[2]); },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }
  return (
    <div className="space-y-5">
      {input.kind === "visit" && <p className={hintClass}>Google verify karne ke liye address maangta hai. Google par address chhupa sakte hain.</p>}
      {input.kind !== "visit" && (
        <div className="space-y-3 rounded-xl border border-slate-300 p-4 dark:border-white/20">
          <h2 className="font-semibold">Dukaan par hain?</h2>
          <p className={hintClass}>Abhi ki location le lein, taaki map par sahi jagah lagana aasaan ho.</p>
          <button type="button" className={`${pin ? ghostButton : primaryButton} w-full`} disabled={busy} onClick={locate}>{busy ? "Location le rahe hain…" : pin ? "Location dobara lein" : "Meri location lein"}</button>
          {pin && (
            <p role="status">
              Location mil gayi{accuracy !== null && `, lagbhag ${accuracy} meter tak sahi`}. <a className="font-semibold text-emerald-700 underline dark:text-emerald-300" href={pin} target="_blank" rel="noopener noreferrer">Map par check karein</a>
            </p>
          )}
          {error && <Problem>{error}</Problem>}
        </div>
      )}
      <Field label="Dukaan / makaan number aur gali" autoComplete="address-line1" maxLength={160} placeholder="Shop 12, Main Bazaar" value={input.address} onChange={(address) => edit({ address })} />
      <Field label="Ilaaka ya landmark (zaroori nahi)" autoComplete="address-line2" maxLength={80} placeholder="Model Town" value={input.area} onChange={(area) => edit({ area })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Sheher" autoComplete="address-level2" maxLength={60} placeholder="Ludhiana" value={input.city} onChange={(city) => edit({ city })} />
        <Field label="PIN code" autoComplete="postal-code" inputMode="numeric" maxLength={6} placeholder="141001" value={input.pincode} onChange={(pincode) => edit({ pincode: pincode.replace(/\D/g, "") })} />
      </div>
      <Field label="State" autoComplete="address-level1" maxLength={60} placeholder="Punjab" value={input.state} onChange={(state) => edit({ state })} />
      {input.kind !== "shop" && <Field label="Kin sheheron ya ilaakon me jaate hain?" maxLength={300} placeholder="Ludhiana, Khanna, Jagraon" value={input.serviceAreas} onChange={(serviceAreas) => edit({ serviceAreas })} />}
    </div>
  );
}

function ContactStep({ input, edit }: StepProps) {
  return (
    <div className="space-y-5">
      <Field label="Business ka phone number" type="tel" autoComplete="tel" maxLength={20} placeholder="98XXXXXXXX" value={input.phone} onChange={(phone) => edit({ phone })} />
      <Field label="Website (zaroori nahi)" type="url" inputMode="url" maxLength={200} placeholder="https://aapkiwebsite.com" value={input.website} onChange={(website) => edit({ website })} />
      <fieldset>
        <legend className="text-sm font-medium">Kaunse din khula rehta hai?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {DAYS.map((day, i) => {
            const on = input.days.includes(i);
            return <button key={day} type="button" aria-pressed={on} className={chip(on)} onClick={() => edit({ days: on ? input.days.filter((x) => x !== i) : [...input.days, i].sort() })}>{day}</button>;
          })}
        </div>
      </fieldset>
      <label className="flex min-h-[44px] items-center gap-3 text-base">
        <input type="checkbox" className="h-5 w-5 shrink-0 accent-emerald-600" checked={input.allDay} onChange={(e) => edit({ allDay: e.target.checked })} />
        24 ghante khula
      </label>
      {!input.allDay && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Khulta hai" type="time" value={input.opens} onChange={(opens) => edit({ opens })} />
          <Field label="Band hota hai" type="time" value={input.closes} onChange={(closes) => edit({ closes })} />
        </div>
      )}
      <p className={hintClass}>Kisi din ka time alag ho to use Google par badal sakte hain.</p>
    </div>
  );
}

function AboutStep({ input, edit }: StepProps) {
  return (
    <div className="space-y-4">
      <p className={hintClass}>Ye Google par logon ko dikhta hai. Likhna zaroori nahi hai. Madad ke liye ek namoona chunein aur [ ] wali jagah badlein.</p>
      <div className="flex flex-wrap gap-2">
        {descriptionIdeas(input).map((idea) => <button key={idea.label} type="button" className={chip(input.description === idea.text)} onClick={() => edit({ description: idea.text })}>{idea.label}</button>)}
      </div>
      <label className="block text-sm font-medium">Description<textarea className={inputClass} rows={7} maxLength={DESCRIPTION_MAX} value={input.description} onChange={(e) => edit({ description: e.target.value })} /></label>
      <p className={hintClass}>{input.description.length} / {DESCRIPTION_MAX}</p>
    </div>
  );
}

function Pending({ checks, go }: { checks: ListingCheck[]; go?: (step: ListingStep) => void }) {
  return (
    <ul className="space-y-3">
      {checks.map((c) => (
        <li key={c.id} className="dash-card p-4">
          <p className="font-semibold">{c.label}{!c.must && <span className="font-normal text-slate-600 dark:text-slate-400"> (achha rahega)</span>}</p>
          <p className={hintClass}>{c.help}</p>
          {go && <button type="button" className="min-h-[44px] font-semibold text-emerald-700 dark:text-emerald-300" onClick={() => go(c.step)}>Abhi bharein</button>}
        </li>
      ))}
    </ul>
  );
}

export default function ListingWizard({ id }: { id: string }) {
  const router = useRouter();
  const [listing, setListing] = useState<Listing | null>(null);
  const [input, setInput] = useState<ListingInput>(emptyListing);
  const [step, setStep] = useState<ListingStep>("kind");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "failed">("saved");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const latest = useRef(emptyListing);
  const dirty = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    listingApi<{ listing: Listing }>(`/${id}`)
      .then(({ listing: saved }) => {
        latest.current = saved.input;
        setInput(saved.input);
        setListing(saved);
        if (saved.status !== "draft") setStep("review");
        else if (saved.input.kind) setStep(listingChecks(saved.input).find((c) => c.must && !c.ok)?.step || "review");
      })
      .catch((e) => setError(e.message));
  }, [id]);

  /** Saves run one after another, so an older save can never overwrite a newer one. */
  const save = useCallback(() => {
    clearTimeout(timer.current);
    const next = queue.current.catch(() => {}).then(async () => {
      if (!dirty.current) return;
      dirty.current = false;
      setSaveState("saving");
      try {
        await listingApi(`/${id}`, "PUT", { input: latest.current });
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

  useEffect(() => {
    const leave = () => { if (dirty.current) void save().catch(() => {}); };
    document.addEventListener("visibilitychange", leave);
    return () => { document.removeEventListener("visibilitychange", leave); leave(); };
  }, [save]);

  const edit = (change: Partial<ListingInput>) => {
    latest.current = { ...latest.current, ...change };
    setInput(latest.current);
    dirty.current = true;
    setSaveState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save().catch(() => {}), 800);
  };

  if (error && !listing) return <div className="mx-auto max-w-2xl space-y-4 p-4"><Problem>{error}</Problem><Link href="/dashboard/google-maps" className={ghostButton}>Wapas jaayein</Link></div>;
  if (!listing) return <p className="p-6 text-sm">Load ho raha hai…</p>;

  const checks = listingChecks(input);
  const progress = listingProgress(input);
  const index = listingSteps.findIndex((s) => s.id === step);
  const go = (to: ListingStep) => {
    setStep(to);
    setError("");
    void save().catch(() => {});
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => heading.current?.focus());
  };
  async function act(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e: any) {
      setError(e.message);
      window.scrollTo({ top: 0 });
    } finally {
      setBusy(false);
    }
  }
  const setStatus = (status: ListingStatus, mapsUrl?: string) => void act(async () => {
    await save();
    setListing((await listingApi<{ listing: Listing }>(`/${id}`, "PUT", { status, mapsUrl })).listing);
    window.scrollTo({ top: 0 });
  });
  const remove = () => void act(async () => {
    clearTimeout(timer.current);
    dirty.current = false;
    await queue.current.catch(() => {});
    await listingApi(`/${id}`, "DELETE");
    router.push("/dashboard/google-maps");
  });

  const stepDone = (s: ListingStep) => (s === "review" ? listing.status === "live" : checks.filter((c) => c.step === s && c.must).every((c) => c.ok) && (s !== "about" || Boolean(input.description)));
  const here = checks.filter((c) => c.step === step && !c.ok);
  const blocking = checks.filter((c) => c.must && !c.ok);
  const reviewTitle = !progress.ready ? "Thodi jaankari baaki hai" : listing.status === "live" ? "Google Maps par live" : listing.status === "submitted" ? "Ab verify karein" : TITLES.review;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-32 pt-4">
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <Link href="/dashboard/google-maps" className="font-semibold text-emerald-700 dark:text-emerald-300">← Saari listings</Link>
        <span role="status" className="text-sm text-slate-600 dark:text-slate-400">{saveState === "saved" ? "Saved" : saveState === "saving" ? "Save ho raha hai…" : "Save nahi hua, internet check karein"}</span>
      </div>
      <nav aria-label="Listing ke steps" className="mt-2">
        <ol className="grid grid-cols-6 gap-1.5">
          {listingSteps.map((s) => (
            <li key={s.id}>
              <button type="button" aria-label={`${s.label}${stepDone(s.id) ? ", pura" : ""}`} aria-current={s.id === step ? "step" : undefined} onClick={() => go(s.id)} className="flex min-h-[44px] w-full flex-col justify-center">
                <span className={`block h-2 w-full rounded-full ${stepDone(s.id) ? "bg-emerald-600" : "bg-slate-300 dark:bg-white/20"} ${s.id === step ? "ring-2 ring-emerald-600 ring-offset-2 dark:ring-offset-[#070b14]" : ""}`} />
              </button>
            </li>
          ))}
        </ol>
        <p className="text-sm text-slate-600 dark:text-slate-400">Step {index + 1} / {listingSteps.length}</p>
      </nav>

      <h1 ref={heading} tabIndex={-1} className="mb-4 mt-5 font-display text-2xl font-bold outline-none">{step === "review" ? reviewTitle : TITLES[step]}</h1>
      {error && <div className="mb-4"><Problem>{error}</Problem></div>}

      {step === "kind" && <KindStep input={input} edit={edit} />}
      {step === "name" && <NameStep input={input} edit={edit} />}
      {step === "address" && <AddressStep input={input} edit={edit} />}
      {step === "contact" && <ContactStep input={input} edit={edit} />}
      {step === "about" && <AboutStep input={input} edit={edit} />}
      {step === "review" && (
        <>
          {progress.ready ? <PublishStep listing={listing} input={input} busy={busy} onStatus={setStatus} /> : <Pending checks={blocking} go={go} />}
          <div className="mt-8 border-t border-slate-200 pt-4 dark:border-white/10">
            {confirmDelete ? (
              <div className="space-y-3">
                <p>Ye listing yahan se hat jaayegi. Google par jo hai wo waise hi rahega.</p>
                <div className="flex gap-3">
                  <button type="button" className={`${ghostButton} flex-1`} onClick={() => setConfirmDelete(false)}>Rehne dein</button>
                  <button type="button" className={`${ghostButton} flex-1 !text-red-600 dark:!text-red-300`} disabled={busy} onClick={remove}>Haan, hatayein</button>
                </div>
              </div>
            ) : <button type="button" className="min-h-[44px] text-sm font-semibold text-red-600 dark:text-red-300" onClick={() => setConfirmDelete(true)}>Yahan se hatayein</button>}
          </div>
        </>
      )}

      {step !== "review" && here.length > 0 && input.kind && <div className="mt-6"><h2 className="mb-2 font-semibold">Is step me baaki</h2><Pending checks={here} /></div>}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:left-[260px] dark:border-white/10 dark:bg-[#0d1424]">
        <div className="mx-auto flex max-w-2xl gap-3 px-4 py-3">
          {index > 0 && <button type="button" className={`${ghostButton} ${step === "review" ? "flex-1" : ""}`} onClick={() => go(listingSteps[index - 1].id)}>Peeche</button>}
          {step !== "review" && <button type="button" className={`${primaryButton} flex-1`} disabled={step === "kind" && !input.kind} onClick={() => go(listingSteps[index + 1].id)}>Aage</button>}
        </div>
      </div>
    </div>
  );
}
