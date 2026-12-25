"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Summary = {
  whatsapp: boolean; facebookPages: number; messaging: boolean; instagram: boolean; leadAlerts: boolean;
  aiChatbot: boolean; aiSource: string; aiKeys: { provider: string; ending: string }[]; aiCredits: number;
  webhook: { enabled: boolean; url: string; secret: string; lastStatus: string | null; lastSentAt: string | null };
  error?: string;
};

const inp = "mt-1 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-white/20";

function Card({ title, desc, on, status, href, cta }: { title: string; desc: string; on: boolean; status: string; href: string; cta: string }) {
  return (
    <div className="card flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${on ? "bg-emerald/15 text-emerald" : "bg-slate-500/15 text-slate-500"}`}>{on ? "Connected" : "Not set"}</span>
      </div>
      <p className="muted mt-2 flex-1 text-sm">{desc}</p>
      <p className="mt-2 text-xs">{status}</p>
      <Link href={href} className="mt-3 text-sm font-semibold text-emerald hover:underline">{cta} →</Link>
    </div>
  );
}

export default function AddOns() {
  const [s, setS] = useState<Summary | null>(null);
  const [url, setUrl] = useState(""), [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(""), [error, setError] = useState(""), [notice, setNotice] = useState("");

  const apply = (d: Summary) => { setS(d); setUrl(d.webhook.url); setEnabled(d.webhook.enabled); };
  useEffect(() => { fetch("/api/dashboard/add-ons", { cache: "no-store" }).then(async (r) => { const d = await r.json(); if (!r.ok || !d?.webhook) throw Error(); apply(d); }).catch(() => setError("Load nahi ho paya. Dobara login karke try karein.")); }, []);

  async function act(action: string, ok: string) {
    setBusy(action); setError(""); setNotice("");
    try {
      const r = await fetch("/api/dashboard/add-ons", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, url, enabled }) });
      const d = await r.json();
      if (d.webhook) apply(d);
      if (!r.ok) throw Error(d.error || "Failed");
      setNotice(ok);
    } catch (e: any) { setError(e.message); } finally { setBusy(""); }
  }

  if (!s) return <p className="p-6 text-sm">{error || "Loading…"}</p>;
  return (
    <div className="space-y-6">
      <div className="rounded-[28px] bg-gradient-to-r from-emerald-700 to-emerald-600 p-7 text-white shadow-xl">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white/75">Add-ons & Connections</p>
        <h1 className="mt-2 text-3xl font-bold">Sab kuch ek jagah</h1>
        <p className="mt-2 max-w-3xl text-white/85">Meta ads ki leads, WhatsApp API, Messenger/Instagram DMs, AI chatbot aur aapke baahar ke tools (Zapier, Pabbly, Google Sheets) yahan se jodein.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card title="WhatsApp API" desc="Apne Meta app se WhatsApp Cloud API jodein. Messages Inbox aur CRM me aate hain." on={s.whatsapp} status={s.whatsapp ? "Number connected" : "Abhi nahi juda"} href="/dashboard/channels" cta="Channels kholein" />
        <Card title="Meta Ads leads → CRM" desc="Facebook/Instagram lead form ki har lead seedha Lead CRM me." on={s.facebookPages > 0} status={s.facebookPages ? `${s.facebookPages} Page connected` : "Page nahi juda"} href="/dashboard/lead-crm" cta="Page jodein" />
        <Card title="Messenger + Instagram DMs" desc="Page aur Instagram ke DMs CRM me, keyword aur AI auto-reply ke saath." on={s.messaging} status={s.messaging ? (s.instagram ? "Messenger + Instagram on" : "Messenger on") : "Off"} href="/dashboard/lead-crm" cta="DMs chalu karein" />
        <Card title="Keyword chatbot" desc="Keyword par turant jawab, buttons ke saath. Free, koi AI kharcha nahi." on={true} status="Rules Automation me banayein" href="/dashboard/automations" cta="Rules banayein" />
        <Card title="AI chatbot" desc="Rule match na ho to AI aapke business info se jawab deta hai." on={s.aiChatbot} status={s.aiChatbot ? (s.aiSource === "credits" ? `AI credits · ${s.aiCredits} baaki` : "Apni AI key se") : s.aiKeys.length ? "Key judi hai, chatbot OFF" : "Off"} href="/dashboard/ai-chatbot" cta="AI chatbot set karein" />
        <Card title="Nayi lead ka WhatsApp alert" desc="Har nayi lead aapke apne WhatsApp number par turant." on={s.leadAlerts} status={s.leadAlerts ? "On" : "Off"} href="/dashboard/ad-maker" cta="Alert set karein" />
      </div>

      <section className="card space-y-4 p-6">
        <div>
          <h2 className="text-lg font-bold">Third-party add-ons (Zapier, Pabbly, Make, Google Sheets, dusra CRM)</h2>
          <p className="muted mt-1 text-sm">Har nayi lead (Meta ads form, WhatsApp, Messenger, Instagram) is URL par JSON me bhej di jayegi. Baahar se khareeda koi bhi tool jiska &quot;Webhook&quot; trigger hai, isse jud jayega.</p>
        </div>
        <ol className="muted list-decimal space-y-1 pl-5 text-sm">
          <li>Apne tool me naya workflow banayein, trigger me <b>&quot;Webhook&quot;</b> / <b>&quot;Catch Hook&quot;</b> chunein (Zapier: Webhooks by Zapier → Catch Hook; Pabbly: Webhook).</li>
          <li>Tool jo webhook URL de (https://… se shuru), use copy karke neeche paste karein.</li>
          <li>&quot;Save&quot; dabayein, phir &quot;Test lead bhejein&quot;. Tool me test lead dikhni chahiye.</li>
          <li>Ab tool me aage ka step jodein (Google Sheet me row, email, dusra CRM…).</li>
        </ol>
        <input className={inp} placeholder="https://hooks.zapier.com/hooks/catch/…" value={url} onChange={(e) => setUrl(e.target.value)} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Har nayi lead bhejein</label>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" disabled={busy !== ""} onClick={() => void act("save_webhook", "Saved.")}>{busy === "save_webhook" ? "Saving…" : "Save"}</button>
          <button className="btn-ghost" disabled={busy !== "" || !s.webhook.url} onClick={() => void act("test_webhook", "Test lead bhej di.")}>{busy === "test_webhook" ? "Bhej rahe hain…" : "Test lead bhejein"}</button>
        </div>
        {s.webhook.lastStatus && <p className="muted text-xs">Last: {s.webhook.lastStatus}{s.webhook.lastSentAt ? ` · ${new Date(s.webhook.lastSentAt).toLocaleString()}` : ""}</p>}
        {s.webhook.secret && <p className="muted break-all text-xs">Signing secret (optional, security check ke liye): <code>{s.webhook.secret}</code>. Header <code>X-Signature-256</code> = sha256 HMAC of body.</p>}
        <p className="muted text-xs">Data fields: event, source, name, phone, details, receivedAt.</p>
        {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-500">{error}</p>}
        {notice && <p role="status" className="rounded-xl bg-emerald/10 p-3 text-sm text-emerald">{notice}</p>}
      </section>
    </div>
  );
}
