"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ghostButton, hintClass, primaryButton, Problem } from "@/components/ads/shared";
import { listingProgress } from "@/lib/maps-listing";
import { listingApi, type Listing } from "./api";

const STATUS = {
  draft: ["Draft", "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"],
  submitted: ["Google verify baaki", "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"],
  live: ["Google Maps par", "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"],
} as const;

export default function ListingHome() {
  const router = useRouter();
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listingApi<{ listings: Listing[] }>().then((d) => setListings(d.listings)).catch((e) => setError(e.message));
  }, []);

  async function create() {
    setBusy(true);
    setError("");
    try {
      const { listing } = await listingApi<{ listing: Listing }>("", "POST", {});
      router.push(`/dashboard/google-maps/${listing.id}`);
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 pb-24 pt-6">
      <header>
        <h1 className="font-display text-2xl font-bold">Apna business Google Maps par laayein</h1>
        <p className={`mt-2 ${hintClass}`}>Sawalon ke jawab dein aur listing taiyar karein. Phir hum batayenge ki Google par kaunsi cheez kahan daalni hai. Google ki listing free hai.</p>
        <button className={`${primaryButton} mt-4 w-full`} disabled={busy} onClick={() => void create()}>{busy ? "Khul raha hai…" : listings?.length ? "Ek aur jagah jodein" : "Shuru karein"}</button>
      </header>
      {error && <Problem>{error}</Problem>}
      {!listings && !error && <p className={hintClass}>Load ho raha hai…</p>}
      {listings && listings.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Aapki listings</h2>
          <ul className="space-y-3">
            {listings.map((listing) => {
              const [label, tone] = STATUS[listing.status];
              const progress = listingProgress(listing.input);
              return (
                <li key={listing.id} className="dash-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold">{listing.input.name || "Nayi listing"}</h3>
                      <p className={hintClass}>{listing.status === "draft" ? `${progress.total} me se ${progress.done} jaankari puri` : listing.input.city}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{label}</span>
                  </div>
                  <div className="mt-4 flex gap-3">
                    <Link href={`/dashboard/google-maps/${listing.id}`} className={`${listing.status === "live" ? ghostButton : primaryButton} flex-1`}>{listing.status === "live" ? "Kholein" : "Aage badhein"}</Link>
                    {listing.status === "live" && <a href={listing.mapsUrl} target="_blank" rel="noopener noreferrer" className={ghostButton}>Maps par dekhein</a>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
