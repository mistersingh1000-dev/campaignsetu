"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { adChecks, adReadiness, formatMoney } from "@/lib/ad-maker";
import AdConnections from "./AdConnections";
import { api, ghostButton, hintClass, primaryButton, Problem, type Ad, type ConnectionInfo } from "./shared";

type Results = { statusLabel: string; reason: string | null; spend: number; reach: number; results: number; costPerResult: number | null };

const RESULT_NAME = { whatsapp: "WhatsApp chats", leads: "Leads", engagement: "Engagement", "": "Results" };
const STATUS = {
  draft: ["Draft", "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"],
  publishing: ["Ban raha hai", "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"],
  ready: ["Start karna baaki", "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"],
  active: ["Chalu", "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"],
  paused: ["Ruka hua", "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"],
} as const;

function AdCard({ ad, info, onCopy, busy }: { ad: Ad; info: ConnectionInfo; onCopy: () => void; busy: boolean }) {
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState("");
  const built = ad.status !== "draft" && ad.status !== "publishing";
  useEffect(() => {
    if (built) api<{ results: Results }>(`drafts/${ad.id}/results`).then((d) => setResults(d.results)).catch((e) => setError(e.message));
  }, [ad.id, built]);
  const progress = adReadiness(adChecks(ad.input, info.connection));
  const currency = info.connection.currency || "INR";
  const [label, tone] = STATUS[ad.status];
  const stats: [string, string][] = results
    ? [[RESULT_NAME[ad.input.goal], results.results.toLocaleString("en-IN")], ["Kharcha", formatMoney(results.spend, currency)], ["Logon ne dekha", results.reach.toLocaleString("en-IN")]]
    : [];
  return (
    <li className="dash-card p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 break-words font-semibold">{ad.name}</h3>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{label}</span>
      </div>
      {!built && (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${progress.percent}%` }} /></div>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{progress.ready ? "Ad taiyar hai, Meta par bana sakte hain" : `${progress.total} me se ${progress.done} kaam pure`}</p>
        </div>
      )}
      {results && (
        <>
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {stats.map(([name, value]) => (
              <div key={name}><dd className="text-lg font-bold tabular-nums">{value}</dd><dt className="text-xs text-slate-600 dark:text-slate-400">{name}</dt></div>
            ))}
          </dl>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Meta: {results.statusLabel}{results.costPerResult !== null && ` · ek result ${formatMoney(results.costPerResult, currency)}`}
          </p>
          {results.reason && <div className="mt-2"><Problem>{results.reason}</Problem></div>}
        </>
      )}
      {error && <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{error}</p>}
      <div className="mt-4 flex gap-3">
        <Link href={`/dashboard/ad-maker/${ad.id}`} className={`${built ? ghostButton : primaryButton} flex-1`}>{built ? "Kholein" : "Aage badhein"}</Link>
        {built && <button className={ghostButton} disabled={busy} onClick={onCopy}>Copy banayein</button>}
      </div>
    </li>
  );
}

export default function AdHome() {
  const router = useRouter();
  const [info, setInfo] = useState<ConnectionInfo | null>(null);
  const [ads, setAds] = useState<Ad[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [connection, list] = await Promise.all([api<ConnectionInfo>("connection"), api<{ ads: Ad[] }>("drafts")]);
      setInfo(connection);
      setAds(list.ads);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function create(copyOf?: string) {
    setBusy(true);
    setError("");
    try {
      const { ad } = await api<{ ad: Ad }>("drafts", "POST", { copyOf });
      router.push(`/dashboard/ad-maker/${ad.id}`);
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 pb-24 pt-6">
      <header>
        <h1 className="font-display text-2xl font-bold">Facebook aur Instagram ad banayein</h1>
        <p className={`mt-2 ${hintClass}`}>6 chhote steps. Ad Meta par chalta hai aur paisa seedha Meta ko jaata hai. Leads aur messages aapke CRM aur WhatsApp par aate hain.</p>
        <button className={`${primaryButton} mt-4 w-full`} disabled={busy || !info} onClick={() => void create()}>{busy ? "Khul raha hai…" : "Naya ad banayein"}</button>
      </header>
      {error && <Problem>{error}</Problem>}
      {!info && !error && <p className={hintClass}>Load ho raha hai…</p>}
      {info && (
        <>
          <div>
            <h2 className="mb-3 text-lg font-bold">Connections</h2>
            <AdConnections info={info} onChange={load} />
          </div>
          {ads.length > 0 && (
            <div>
              <h2 className="mb-3 text-lg font-bold">Aapke ads</h2>
              <ul className="space-y-3">{ads.map((ad) => <AdCard key={ad.id} ad={ad} info={info} busy={busy} onCopy={() => void create(ad.id)} />)}</ul>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Link href="/dashboard/lead-crm" className={ghostButton}>Leads dekhein</Link>
            <Link href="/dashboard/chat" className={ghostButton}>Inbox kholein</Link>
          </div>
        </>
      )}
    </div>
  );
}
