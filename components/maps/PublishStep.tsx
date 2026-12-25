"use client";

import { useState } from "react";
import { ghostButton, hintClass, inputClass, primaryButton } from "@/components/ads/shared";
import { listingCopyRows, mapsPinUrl, mapsSearchUrl, type ListingInput, type ListingStatus } from "@/lib/maps-listing";
import type { Listing } from "./api";

function Part({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <section className="dash-card space-y-3 p-4">
      <h2 className="text-lg font-bold">{number}. {title}</h2>
      {children}
    </section>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [state, setState] = useState<"" | "done" | "failed">("");
  return (
    <li className="flex items-center gap-3 border-t border-slate-200 py-3 first:border-t-0 dark:border-white/10">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-slate-600 dark:text-slate-400">{label}</p>
        <p className="select-text whitespace-pre-wrap break-words font-medium">{value}</p>
        {state === "failed" && <p className="text-sm text-red-700 dark:text-red-300">Copy nahi hua. Text ko daba kar copy karein.</p>}
      </div>
      <button type="button" aria-label={`${label} copy karein`} className={`${ghostButton} shrink-0 !px-4`} onClick={() => void navigator.clipboard.writeText(value).then(() => setState("done")).catch(() => setState("failed"))}>{state === "done" ? "Copied" : "Copy"}</button>
    </li>
  );
}

function VideoTips({ input }: { input: ListingInput }) {
  const tips = input.kind === "visit"
    ? ["Aapke address ke paas ki gali ka board ya koi jaani-pehchaani jagah.", "Kaam ke auzaar, saaman ya branded gaadi.", "Aap kaam karte hue, ya business ke naam wala bill ya permit."]
    : ["Bahar se: gali ka board, dukaan number, aas-paas ki dukaanein.", "Dukaan ka board, jisme wahi naam ho jo Google par likha hai.", "Andar se: jo sirf maalik kar sakta hai, jaise galla ya store room kholna."];
  return (
    <details className="rounded-xl border border-slate-300 p-4 dark:border-white/20">
      <summary className="min-h-[28px] cursor-pointer font-semibold">Google video maange to kya dikhayein</summary>
      <ol className="mt-3 list-decimal space-y-2 pl-5">{tips.map((tip) => <li key={tip}>{tip}</li>)}</ol>
      <p className={`mt-3 ${hintClass}`}>Phone se, ek hi baar me, kam se kam 30 second. Beech me rokein ya edit na karein. Logon ke chehre, bank, Aadhaar ya PAN number na dikhayein.</p>
    </details>
  );
}

/** The last step: put the prepared answers on Google, verify there, then save the live link. */
export default function PublishStep({ listing, input, busy, onStatus }: { listing: Listing; input: ListingInput; busy: boolean; onStatus: (status: ListingStatus, mapsUrl?: string) => void }) {
  const [url, setUrl] = useState(listing.mapsUrl);
  const pin = mapsPinUrl(input);

  if (listing.status === "live") {
    const message = `${input.name.trim()} ab Google Maps par hai. Rasta yahan dekhein: ${listing.mapsUrl}`;
    return (
      <div className="space-y-4">
        <p>Aapka business Google Maps par hai. Ye link customers ko bhejein.</p>
        <a className={`${primaryButton} w-full`} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(message)}`}>WhatsApp par link bhejein</a>
        <a className={`${ghostButton} w-full`} target="_blank" rel="noopener noreferrer" href={listing.mapsUrl}>Google Maps par dekhein</a>
        <p className={hintClass}>Phone, time ya address badle to Google par bhi badlein: <a className="font-semibold text-emerald-700 underline dark:text-emerald-300" href="https://business.google.com/" target="_blank" rel="noopener noreferrer">Google Business Profile kholein</a>.</p>
        <button type="button" className="min-h-[44px] text-sm font-semibold text-slate-600 underline dark:text-slate-400" disabled={busy} onClick={() => onStatus("submitted")}>Link badlein</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {listing.status === "draft" && (
        <>
          <Part number={1} title="Dekhein ki pehle se to nahi hai">
            <p className={hintClass}>Kabhi-kabhi Google par dukaan pehle se hoti hai. Mil jaaye to use kholein, &quot;Claim this business&quot; dabayein aur nayi listing na banayein.</p>
            <a className={`${ghostButton} w-full`} href={mapsSearchUrl(input)} target="_blank" rel="noopener noreferrer">Google Maps par dhoondhein</a>
          </Part>
          <Part number={2} title="Google par ye jaankari daalein">
            <p className={hintClass}>Apne business wale Gmail se sign in karein. Google jo pooche wo yahan se copy karke paste karein.</p>
            <a className={`${primaryButton} w-full`} href="https://business.google.com/add" target="_blank" rel="noopener noreferrer">Google ka form kholein</a>
            <ul>{listingCopyRows(input).map((row) => <CopyRow key={row.label} {...row} />)}</ul>
            <p className={hintClass}>
              Category ke liye Google ki list me se sabse milti-julti chunein.
              {input.kind === "visit" && " Google pooche ki customer aapki jagah aate hain, to \"No\" chunein. Tab address logon ko nahi dikhega."}
              {input.kind === "both" && " Google pooche ki customer aapki jagah aate hain, to \"Yes\" chunein, aur service areas bhi daalein."}
            </p>
            {pin && <a className="inline-flex min-h-[44px] items-center font-semibold text-emerald-700 underline dark:text-emerald-300" href={pin} target="_blank" rel="noopener noreferrer">Map par apni li hui jagah dekhein</a>}
          </Part>
          <button type="button" className={`${primaryButton} w-full`} disabled={busy} onClick={() => onStatus("submitted")}>{busy ? "Save ho raha hai…" : "Google par daal diya, aage badhein"}</button>
        </>
      )}
      {listing.status === "submitted" && (
        <>
          <Part number={1} title="Google par verify karein">
            <p>Google check karta hai ki business aapka hi hai. Tarika Google chunta hai: phone, SMS, email, video ya daak se code.</p>
            <a className={`${primaryButton} w-full`} href="https://business.google.com/" target="_blank" rel="noopener noreferrer">Google par verify karein</a>
            <VideoTips input={input} />
            <p className={hintClass}>Google ka check aam taur par 5 working din tak leta hai. Code kisi ko na batayein. Verify hone tak naam, address aur category na badlein.</p>
          </Part>
          <Part number={2} title="Live hone par link yahan daalein">
            <p className={hintClass}>Google Maps me apna business kholein, Share dabayein, Copy link karein.</p>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onStatus("live", url); }}>
              <label className="block text-sm font-medium">Google Maps link<input className={inputClass} type="url" inputMode="url" required placeholder="https://maps.app.goo.gl/..." value={url} onChange={(e) => setUrl(e.target.value)} /></label>
              <button className={`${primaryButton} w-full`} disabled={busy}>{busy ? "Save ho raha hai…" : "Link save karein"}</button>
            </form>
          </Part>
          <button type="button" className={`${ghostButton} w-full`} disabled={busy} onClick={() => onStatus("draft")}>Copy wali jaankari dobara dekhein</button>
        </>
      )}
    </div>
  );
}
