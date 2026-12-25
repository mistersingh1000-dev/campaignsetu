"use client";

import { useState } from "react";
import { Choice } from "@/components/ads/AdWizard";
import { api, ghostButton, hintClass, primaryButton, Problem } from "@/components/ads/shared";
import type { GoogleAdsConnection } from "@/lib/google-ad-maker";
import { signInLink, type Conn } from "./shared";

/** Google sign-in and the choice of ad account, on the home page and inside the wizard. */
export default function GoogleConnect({ connection, next, onChange }: { connection: GoogleAdsConnection; next: string; onChange: (c: GoogleAdsConnection) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [changing, setChanging] = useState(false);
  const { account, accounts } = connection;

  async function run(work: () => Promise<Conn>) {
    setBusy(true);
    setError("");
    try {
      onChange((await work()).connection);
      setChanging(false);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!connection.configured) {
    return (
      <section className="dash-card space-y-2 p-4">
        <h2 className="font-semibold">Google sign in jald chalu hoga</h2>
        <p className={hintClass}>Tab tak aap poora ad bana kar save kar sakte hain. Sign in chalu hote hi ise Google par bhej sakenge.</p>
      </section>
    );
  }
  if (!connection.signedIn) {
    return (
      <section className="dash-card space-y-4 p-4">
        <div>
          <h2 className="font-semibold">{connection.needsReconnect ? "Google se dobara sign in karein" : "Apna Google Ads account jodein"}</h2>
          <p className={`mt-1 ${hintClass}`}>Usi Gmail se sign in karein jisme aapka Google Ads account hai. Koi token ya ID copy nahi karni. Ad ka paisa seedha Google leta hai.</p>
        </div>
        <a href={signInLink(next)} className={`${primaryButton} w-full`}>Google se sign in karein</a>
        <p className={hintClass}>Google Ads account nahi hai? <a className="font-semibold text-emerald-700 underline dark:text-emerald-300" href="https://ads.google.com" target="_blank" rel="noopener noreferrer">ads.google.com</a> par free me banayein.</p>
      </section>
    );
  }
  const choosing = changing || !account;
  return (
    <section className="dash-card space-y-4 p-4">
      <div className="flex items-start gap-3">
        <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${account ? "bg-emerald-500" : "bg-amber-400"}`} />
        <div className="min-w-0">
          <h2 className="break-words font-semibold">{account ? account.name : "Google Ads account chunein"}</h2>
          <p className={hintClass}>{account ? `${account.id.replace(/(\d{3})(\d{3})(\d+)/, "$1-$2-$3")} · ${account.currency}${account.test ? " · Test account, ad sach me nahi chalega" : ""}` : accounts.length ? "Ad isi account me banega aur paisa isi se katega." : ""}</p>
        </div>
      </div>
      {connection.problem && <Problem>{connection.problem}</Problem>}
      {error && <Problem>{error}</Problem>}
      {choosing && accounts.length > 0 && (
        <div className="space-y-3">
          {accounts.map((a) => <Choice key={a.id} on={a.id === account?.id} onClick={() => { if (!busy) void run(() => api<Conn>("google/connection", "POST", { accountId: a.id })); }} title={a.name} detail={`${a.id} · ${a.currency}`} />)}
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {!choosing && accounts.length > 1 && <button type="button" className={ghostButton} disabled={busy} onClick={() => setChanging(true)}>Account badlein</button>}
        <button type="button" className={ghostButton} disabled={busy} onClick={() => void run(() => api<Conn>("google/connection?fresh=1"))}>{busy ? "Check ho raha hai…" : "Dobara check karein"}</button>
        <button type="button" className="min-h-[44px] text-sm font-semibold text-red-600 dark:text-red-300" disabled={busy} onClick={() => void run(async () => { await api("google/connection", "DELETE"); return api<Conn>("google/connection"); })}>Google hatayein</button>
      </div>
    </section>
  );
}
