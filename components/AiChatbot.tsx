"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Provider = { id: "gemini" | "openai" | "claude"; name: string; keyUrl: string; keyHint: string };
type State = {
  settings: { enabled: boolean; source: "own_key" | "credits"; provider: Provider["id"] | null; businessInfo: string; language: string };
  keys: { provider: Provider["id"]; ending: string }[];
  balance: number;
  platformAvailable: boolean;
  providers: Provider[];
  packs: { id: string; name: string; credits: number; price: number }[];
  testReply?: string;
  error?: string;
};

const inp = "mt-1 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-white/20";

export default function AiChatbot() {
  const [s, setS] = useState<State | null>(null);
  const [form, setForm] = useState<State["settings"] | null>(null);
  const [keyProvider, setKeyProvider] = useState<Provider["id"]>("gemini");
  const [key, setKey] = useState("");
  const [testMsg, setTestMsg] = useState("Hi, aapki service ka price kya hai?");
  const [busy, setBusy] = useState(""), [error, setError] = useState(""), [notice, setNotice] = useState("");

  const apply = (d: State) => { setS(d); setForm((f) => f || d.settings); };
  useEffect(() => { fetch("/api/dashboard/ai-chatbot", { cache: "no-store" }).then(async (r) => { const d = await r.json(); if (!r.ok || !d?.settings) throw Error(); apply(d); }).catch(() => setError("Load nahi ho paya.")); }, []);

  async function act(action: string, extra: Record<string, unknown> = {}, ok = "Saved.") {
    setBusy(action); setError(""); setNotice("");
    try {
      const r = await fetch("/api/dashboard/ai-chatbot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }) });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || "Failed");
      setS(d); if (action === "save") setForm(d.settings);
      setNotice(d.testReply ? "" : ok);
      return d as State;
    } catch (e: any) { setError(e.message); } finally { setBusy(""); }
  }

  if (!s || !form) return <p className="p-6 text-sm">{error || "Loading…"}</p>;
  const hasKey = s.keys.length > 0;
  const ready = form.source === "credits" ? s.platformAvailable && s.balance > 0 : hasKey;

  return (
    <div className="space-y-6">
      <div className="rounded-[28px] bg-gradient-to-r from-emerald-700 to-emerald-600 p-7 text-white shadow-xl">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white/75">AI Chatbot</p>
        <h1 className="mt-2 text-3xl font-bold">Har message ka AI se jawab</h1>
        <p className="mt-2 max-w-3xl text-white/85">Jab koi keyword rule match nahi hota, AI aapke business ki jaankari padh kar WhatsApp, Messenger aur Instagram par khud jawab deta hai. Keyword rules pehle chalte hain.</p>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-500">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-emerald/10 p-3 text-sm text-emerald">{notice}</p>}

      <section className="card space-y-4 p-6">
        <h2 className="text-lg font-bold">1. AI ka kharcha kaise dena hai?</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <label className={`cursor-pointer rounded-2xl border p-4 ${form.source === "own_key" ? "border-emerald bg-emerald/5" : ""}`} style={{ borderColor: form.source === "own_key" ? undefined : "var(--line)" }}>
            <input type="radio" className="mr-2" checked={form.source === "own_key"} onChange={() => setForm({ ...form, source: "own_key" })} />
            <b>Apni AI key</b>
            <p className="muted mt-1 text-sm">Gemini / ChatGPT / Claude ki apni API key. Bill seedha us company ko jata hai. Gemini ka free plan bhi hai.</p>
          </label>
          <label className={`cursor-pointer rounded-2xl border p-4 ${form.source === "credits" ? "border-emerald bg-emerald/5" : ""}`} style={{ borderColor: form.source === "credits" ? undefined : "var(--line)" }}>
            <input type="radio" className="mr-2" checked={form.source === "credits"} onChange={() => setForm({ ...form, source: "credits" })} />
            <b>AI Credits</b> <span className="muted text-sm">· Balance: {s.balance.toLocaleString("en-IN")}</span>
            <p className="muted mt-1 text-sm">Koi key nahi chahiye. 1 credit = 1 AI reply.{!s.platformAvailable && " (Abhi site par credits chalu ho rahe hain.)"}</p>
          </label>
        </div>

        {form.source === "own_key" ? (
          <div className="space-y-3 rounded-2xl border p-4" style={{ borderColor: "var(--line)" }}>
            {hasKey && <p className="text-sm">Judi hui keys: {s.keys.map((k) => <span key={k.provider} className="mr-2 inline-flex items-center gap-2 rounded-full bg-emerald/10 px-3 py-1 text-xs text-emerald">{s.providers.find((p) => p.id === k.provider)?.name} ••••{k.ending}<button type="button" className="underline" onClick={() => void act("remove_key", { provider: k.provider }, "Key hata di.")}>hatayein</button></span>)}</p>}
            <p className="muted text-xs">Ye wahi AI key hai jo website / app maker bhi use karta hai. Chatbot ON karne par AI replies ka kharcha isi key se hoga.</p>
            <div className="grid gap-3 sm:grid-cols-[180px_1fr_auto]">
              <select className={inp} value={keyProvider} onChange={(e) => setKeyProvider(e.target.value as Provider["id"])}>{s.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              <input className={inp} type="password" autoComplete="off" placeholder={s.providers.find((p) => p.id === keyProvider)?.keyHint} value={key} onChange={(e) => setKey(e.target.value)} />
              <button className="btn-primary mt-1" disabled={!key || busy !== ""} onClick={async () => { if (await act("connect_key", { provider: keyProvider, key }, "AI key check karke jod di.")) setKey(""); }}>{busy === "connect_key" ? "Check ho raha hai…" : "Key jodein"}</button>
            </div>
            <a className="text-xs text-emerald underline" href={s.providers.find((p) => p.id === keyProvider)?.keyUrl} target="_blank" rel="noopener noreferrer">{s.providers.find((p) => p.id === keyProvider)?.name} ki API key yahan banayein ↗</a>
            {s.keys.length > 1 && (
              <label className="block text-sm">Chatbot ke liye kaunsi AI?
                <select className={inp} value={form.provider || ""} onChange={(e) => setForm({ ...form, provider: (e.target.value || null) as any })}>
                  <option value="">Pehli judi hui</option>
                  {s.keys.map((k) => <option key={k.provider} value={k.provider}>{s.providers.find((p) => p.id === k.provider)?.name}</option>)}
                </select>
              </label>
            )}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {s.packs.length === 0 && <p className="muted text-sm sm:col-span-3">AI credits jald hi khareed sakenge. Tab tak apni AI key use karein.</p>}
            {s.packs.map((p) => (
              <Link key={p.id} href={`/checkout?plan=${p.id}`} className="rounded-2xl border p-4 hover:border-emerald" style={{ borderColor: "var(--line)" }}>
                <p className="font-semibold">{p.credits.toLocaleString("en-IN")} credits</p>
                <p className="muted text-sm">₹{p.price.toLocaleString("en-IN")} · kabhi expire nahi</p>
                <span className="mt-2 inline-block text-sm font-semibold text-emerald">Khareedein →</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="text-lg font-bold">2. AI ko apne business ke baare me batayein</h2>
        <textarea className={inp + " min-h-40"} maxLength={4000} value={form.businessInfo} onChange={(e) => setForm({ ...form, businessInfo: e.target.value })}
          placeholder={"Business ka naam, kya bechte hain, price list, timing, address, delivery, offers, contact number…\nJitna detail doge, AI utna sahi jawab dega. Jo yahan nahi likha, AI uske baare me 'team jaldi reply karegi' bolega."} />
        <label className="block text-sm">Jawab kis bhasha me?
          <select className={inp} value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
            {["Hinglish", "Hindi", "English", "Punjabi", "the customer's language"].map((l) => <option key={l} value={l}>{l === "the customer's language" ? "Customer jis bhasha me likhe" : l}</option>)}
          </select>
        </label>
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="text-lg font-bold">3. Test karein aur ON karein</h2>
        <div className="flex flex-wrap gap-3">
          <input className={inp + " flex-1"} value={testMsg} onChange={(e) => setTestMsg(e.target.value)} />
          <button className="btn-ghost mt-1" disabled={busy !== "" || !ready} onClick={() => void act("test", { message: testMsg, businessInfo: form.businessInfo })}>{busy === "test" ? "AI soch raha hai…" : "Test reply"}</button>
        </div>
        {s.testReply && <p className="rounded-xl bg-emerald/10 p-3 text-sm"><b>AI:</b> {s.testReply}</p>}
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} disabled={!ready && !form.enabled} />
          AI chatbot ON (keyword rule match na hone par AI jawab dega)
        </label>
        {!ready && <p className="text-xs text-amber-500">{form.source === "credits" ? (s.platformAvailable ? "Pehle credits khareedein." : "Site par AI credits abhi chalu nahi hain. Apni AI key use karein.") : "Pehle apni AI key jodein."}</p>}
        <p className="muted text-xs">Suraksha: ek conversation me 20 second me 1 aur din me max 40 AI replies. STOP likhne wale aur Do-Not-Message contacts ko kabhi reply nahi jata.</p>
        <button className="btn-primary" disabled={busy !== ""} onClick={() => void act("save", form, form.enabled ? "AI chatbot ON hai." : "Saved. AI chatbot OFF hai.")}>{busy === "save" ? "Saving…" : "Save"}</button>
      </section>
    </div>
  );
}
