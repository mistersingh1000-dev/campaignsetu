"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ghostButton, hintClass, primaryButton, Problem } from "@/components/ads/shared";
import { formatMoney, googleChecks, googleReadiness, type GoogleAdsConnection, type GoogleChannel } from "@/lib/google-ad-maker";
import GoogleConnect from "./GoogleConnect";
import { CHANNEL, RESULT_TEXT, type Conn, type GoogleAd } from "./shared";

type Results = { statusLabel: string; reason: string | null; impressions: number; clicks: number; spend: number; costPerClick: number | null; currency: string };

const STATUS = {
  draft: ["Draft", "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"],
  publishing: ["Ban raha hai", "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"],
  ready: ["Start karna baaki", "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"],
  active: ["Chalu", "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"],
  paused: ["Ruka hua", "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"],
} as const;

function AdCard({ ad, connection, busy, onCopy }: { ad: GoogleAd; connection: GoogleAdsConnection; busy: boolean; onCopy: () => void }) {
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState("");
  const built = ad.status !== "draft" && ad.status !== "publishing";
  useEffect(() => {
    if (built) api<{ results: Results }>(`google/drafts/${ad.id}/results`).then((d) => setResults(d.results)).catch((e) => setError(e.message));
  }, [ad.id, built]);
  const progress = googleReadiness(googleChecks(ad.channel, ad.input, connection));
  const [label, tone] = STATUS[ad.status];
  return (
    <li className="dash-card p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 break-words font-semibold">{ad.name}</h3>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{label}</span>
      </div>
      {!built && (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${progress.percent}%` }} /></div>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{progress.ready ? "Ad taiyar hai, Google par bana sakte hain" : `${progress.total} me se ${progress.done} kaam pure`}</p>
        </div>
      )}
      {results && (
        <>
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {[["Clicks", results.clicks.toLocaleString("en-IN")], ["Kharcha", formatMoney(results.spend, results.currency)], ["Kitni baar dikha", results.impressions.toLocaleString("en-IN")]].map(([name, value]) => (
              <div key={name} className="flex flex-col-reverse justify-end"><dt className="text-xs text-slate-600 dark:text-slate-400">{name}</dt><dd className="text-lg font-bold tabular-nums">{value}</dd></div>
            ))}
          </dl>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Google: {results.statusLabel}{results.costPerClick !== null && ` · ek click ${formatMoney(results.costPerClick, results.currency)}`}</p>
          {results.reason && <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{results.reason}</p>}
        </>
      )}
      {error && <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{error}</p>}
      <div className="mt-4 flex gap-3">
        <Link href={`${CHANNEL[ad.channel].path}/${ad.id}`} className={`${built ? ghostButton : primaryButton} flex-1`}>{built ? "Kholein" : "Aage badhein"}</Link>
        {built && <button className={ghostButton} disabled={busy} onClick={onCopy}>Copy banayein</button>}
      </div>
    </li>
  );
}

const TEXT = {
  search: { title: "Google par ad banayein", detail: "Jab koi Google par aapka kaam search kare, tab aapka ad dikhe. Sawalon ke jawab chunte jaayein, ad banta jaayega." },
  youtube: { title: "YouTube par ad banayein", detail: "Aapki video YouTube par logon ko dikhe. Sawalon ke jawab chunte jaayein, ad banta jaayega." },
};

export default function GoogleAdHome({ channel }: { channel: GoogleChannel }) {
  const router = useRouter();
  const [connection, setConnection] = useState<GoogleAdsConnection | null>(null);
  const [ads, setAds] = useState<GoogleAd[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { path } = CHANNEL[channel];

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("google") || "";
    if (RESULT_TEXT[result]) setError(RESULT_TEXT[result]);
    if (result) window.history.replaceState(null, "", path);
    Promise.all([api<Conn>("google/connection"), api<{ ads: GoogleAd[] }>(`google/drafts?channel=${channel}`)])
      .then(([c, list]) => { setConnection(c.connection); setAds(list.ads); })
      .catch((e) => setError(e.message));
  }, [channel, path]);

  async function create(copyOf?: string) {
    setBusy(true);
    setError("");
    try {
      const { ad } = await api<{ ad: GoogleAd }>("google/drafts", "POST", { channel, copyOf });
      router.push(`${path}/${ad.id}`);
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 pb-24 pt-6">
      <header>
        <h1 className="font-display text-2xl font-bold">{TEXT[channel].title}</h1>
        <p className={`mt-2 ${hintClass}`}>{TEXT[channel].detail}</p>
        <button className={`${primaryButton} mt-4 w-full`} disabled={busy || !connection} onClick={() => void create()}>{busy ? "Khul raha hai…" : "Naya ad banayein"}</button>
      </header>
      {error && <Problem>{error}</Problem>}
      {!connection && !error && <p className={hintClass}>Load ho raha hai…</p>}
      {connection && (
        <>
          <GoogleConnect connection={connection} next={path} onChange={setConnection} />
          {ads.length > 0 && (
            <div>
              <h2 className="mb-3 text-lg font-bold">Aapke ads</h2>
              <ul className="space-y-3">{ads.map((ad) => <AdCard key={ad.id} ad={ad} connection={connection} busy={busy} onCopy={() => void create(ad.id)} />)}</ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
