"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ghostButton, hintClass, inputClass, primaryButton, Problem, type ConnectionInfo } from "./shared";

type Alerts = { enabled: boolean; phone: string; template: string; lastSentAt: string | null; lastError: string | null };

function Row({ title, detail, ok, children, open }: { title: string; detail: string; ok: boolean; children: React.ReactNode; open: boolean }) {
  return (
    <details open={open} className="group border-t border-slate-200 first:border-t-0 dark:border-white/10">
      <summary className="flex min-h-[64px] cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${ok ? "bg-emerald-500" : "bg-amber-400"}`} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          <span className="block truncate text-sm text-slate-600 dark:text-slate-400">{detail}</span>
        </span>
        <span className="text-sm font-semibold text-emerald-700 group-open:hidden dark:text-emerald-300">{ok ? "Dekhein" : "Jodein"}</span>
      </summary>
      <div className="space-y-4 px-4 pb-5">{children}</div>
    </details>
  );
}

/** Ad account, WhatsApp API and lead alerts: everything an ad needs, in one card. */
export default function AdConnections({ info, onChange }: { info: ConnectionInfo; onChange: () => Promise<void> }) {
  const { connection } = info;
  const [accountId, setAccountId] = useState("");
  const [token, setToken] = useState("");
  const [phone, setPhone] = useState("");
  const [alerts, setAlerts] = useState<Alerts | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<{ where: string; text: string } | null>(null);

  useEffect(() => {
    api<{ alerts: Alerts }>("alerts").then((d) => { setAlerts(d.alerts); setPhone(d.alerts.phone); }).catch(() => {});
  }, []);

  async function run(where: string, work: () => Promise<void>) {
    setBusy(where);
    setError(null);
    try {
      await work();
    } catch (e: any) {
      setError({ where, text: e.message });
    } finally {
      setBusy("");
    }
  }

  const accountOk = connection.connected && connection.tokenValid !== false;
  return (
    <section aria-label="Connections" className="dash-card overflow-hidden">
      <Row
        title="Meta ad account"
        ok={accountOk}
        open={!connection.connected}
        detail={!connection.connected ? "Facebook aur Instagram par ad chalane ke liye" : accountOk ? `${connection.accountName} · ${connection.pages.length} Page` : "Token kaam nahi kar raha, naya daalein"}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run("account", async () => {
              await api("connection", "POST", { accountId, token });
              setToken("");
              await onChange();
            });
          }}
        >
          <label className="block text-sm font-medium">
            Ad account ID
            <input className={inputClass} inputMode="numeric" autoComplete="off" required placeholder="123456789012345" value={accountId} onChange={(e) => setAccountId(e.target.value)} />
          </label>
          <label className="block text-sm font-medium">
            Permanent token {info.canReuseToken && <span className="font-normal text-slate-500">(khali chhodein to Channels wala token lagega)</span>}
            <input className={inputClass} type="password" autoComplete="off" required={!info.canReuseToken} placeholder="EAA…" value={token} onChange={(e) => setToken(e.target.value)} />
          </label>
          {error?.where === "account" && <Problem>{error.text}</Problem>}
          <button className={`${primaryButton} w-full`} disabled={busy !== ""}>{busy === "account" ? "Meta se check ho raha hai…" : connection.connected ? "Dobara connect karein" : "Ad account connect karein"}</button>
        </form>
        <p className={hintClass}>
          ID aur token kahan milega: <Link href="/api-setup#ads" className="font-semibold text-emerald-700 underline dark:text-emerald-300">step-by-step guide</Link>. Ye ek baar ka kaam hai aur laptop par aasaan rehta hai. Uske baad ad phone se bana sakte hain.
        </p>
        {connection.connected && (
          <button type="button" className="min-h-[44px] text-sm font-semibold text-red-600 dark:text-red-300" disabled={busy !== ""} onClick={() => void run("account", async () => { await api("connection", "DELETE"); await onChange(); })}>
            Ad account hatayein
          </button>
        )}
      </Row>

      <Row title="WhatsApp API" ok={info.whatsappConnected} open={false} detail={info.whatsappConnected ? "Connected, messages CRM Inbox me aate hain" : "CRM Inbox, chatbot aur lead alert ke liye"}>
        <p className={hintClass}>
          {info.whatsappConnected
            ? "Is number par aaye messages Inbox me dikhte hain aur chatbot jawab deta hai."
            : "WhatsApp ad iske bina bhi chalta hai: message Page se jude WhatsApp number par aate hain. API jodne se wahi messages CRM me aate hain aur chatbot jawab deta hai."}
        </p>
        <Link href="/dashboard/channels" className={ghostButton}>Channels kholein</Link>
      </Row>

      <Row title="Lead alert WhatsApp par" ok={alerts?.enabled === true} open={false} detail={alerts?.enabled ? `+${alerts.phone} par alert jaata hai` : "Nayi lead aate hi aapke phone par message"}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run("alerts", async () => setAlerts((await api<{ alerts: Alerts }>("alerts", "POST", { enabled: true, phone })).alerts));
          }}
        >
          <p className={hintClass}>Lead form, WhatsApp, Messenger ya Instagram se naya customer aate hi uska naam aur number aapke WhatsApp par aayega. Alert aapke API number se jaata hai aur Meta har alert ka chhota charge le sakta hai.</p>
          <label className="block text-sm font-medium">
            Aapka personal WhatsApp number
            <input className={inputClass} type="tel" autoComplete="tel" required placeholder="98XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          {alerts?.enabled && alerts.template !== "APPROVED" && <p className={hintClass}>Alert message Meta ke approval me hai. Approve hone tak alert tabhi aayega jab aapne pichhle 24 ghante me apne API number par message kiya ho.</p>}
          {alerts?.lastError && <Problem>Pichhla alert nahi gaya: {alerts.lastError}</Problem>}
          {error?.where === "alerts" && <Problem>{error.text}</Problem>}
          <div className="flex gap-3">
            <button className={`${primaryButton} flex-1`} disabled={busy !== ""}>{busy === "alerts" ? "Save ho raha hai…" : alerts?.enabled ? "Number badlein" : "Alert chalu karein"}</button>
            {alerts?.enabled && <button type="button" className={ghostButton} disabled={busy !== ""} onClick={() => void run("alerts", async () => setAlerts((await api<{ alerts: Alerts }>("alerts", "POST", { enabled: false })).alerts))}>Band karein</button>}
          </div>
        </form>
      </Row>
    </section>
  );
}
