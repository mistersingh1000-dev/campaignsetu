"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Hook = { callbackUrl: string; verifyToken: string; connected: boolean; phoneNumberId?: string | null; wabaId?: string | null; webhookVerifiedAt?: string | null };

function CopyRow({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="rounded-xl border p-3" style={{ borderColor: "var(--line)" }}>
      <p className="text-xs font-semibold text-emerald">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all text-xs">{value}</code>
        <button
          type="button"
          className="shrink-0 rounded-lg border px-3 py-1 text-xs"
          onClick={() => {
            void navigator.clipboard?.writeText(value);
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          }}
        >
          {done ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

/** Manual WhatsApp Cloud API connection using the customer's own Meta app. */
export default function ManualApiConnect({ onConnected }: { onConnected?: () => void }) {
  const [hook, setHook] = useState<Hook | null>(null);
  const [form, setForm] = useState({ phone_number_id: "", waba_id: "", wa_token: "", app_secret: "", pin: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ display?: string; warnings?: string[] } | null>(null);

  const load = () =>
    fetch("/api/whatsapp/connect", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setHook(d))
      .catch(() => {});
  useEffect(() => {
    void load();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const r = await fetch("/api/whatsapp/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(d.message || d.error || "Connect nahi ho paya.");
      setResult({ display: d.display, warnings: d.warnings });
      setForm((f) => ({ ...f, wa_token: "", app_secret: "", pin: "" }));
      await load();
      onConnected?.();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const field = (key: keyof typeof form, label: string, hint: string, opts: { type?: string; placeholder?: string; required?: boolean } = {}) => (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      <input
        className="mt-1 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-white/20"
        type={opts.type || "text"}
        autoComplete="off"
        spellCheck={false}
        required={opts.required !== false}
        placeholder={opts.placeholder}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
      <span className="muted mt-1 block text-xs">{hint}</span>
    </label>
  );

  return (
    <div className="space-y-5">
      {hook?.connected && (
        <div className="rounded-xl bg-emerald/10 p-3 text-sm text-emerald">
          WhatsApp connected · Phone Number ID <span className="font-mono">{hook.phoneNumberId}</span>. Naya number ya naya token daalna ho to form dobara bharein.
        </div>
      )}
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {field("phone_number_id", "Phone Number ID", "WhatsApp → API Setup page par number ke neeche (sirf numbers).", { placeholder: "1234567890123456" })}
        {field("waba_id", "WhatsApp Business Account ID", "Usi API Setup page par (sirf numbers).", { placeholder: "1029384756473829" })}
        {field("wa_token", "Permanent access token", "Business settings → System users → Generate token (EAA… se shuru).", { type: "password", placeholder: "EAA…" })}
        {field("app_secret", "App Secret", "App settings → Basic → App secret → Show (32 characters).", { type: "password" })}
        {field("pin", "6 digit PIN (optional)", "Naya number register karne ke liye apna 6 digit PIN. Pehle se registered ho to khali chhodein.", { placeholder: "123456", required: false })}
        <div className="flex items-end">
          <button disabled={busy} className="btn-primary w-full justify-center">{busy ? "Meta se check ho raha hai…" : "Connect WhatsApp"}</button>
        </div>
      </form>
      {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-500">{error}</p>}
      {result && (
        <div role="status" className="rounded-xl bg-emerald/10 p-3 text-sm">
          <p className="font-semibold text-emerald">Connected {result.display ? `· ${result.display}` : ""}</p>
          {result.warnings?.length ? <p className="mt-1 text-amber-500">Dhyan dein: {result.warnings.join(" · ")}</p> : null}
          <p className="mt-1">Ab neeche diye Callback URL aur Verify token Meta app ke WhatsApp → Configuration → Webhook me paste karein, aur app ko Publish karein.</p>
        </div>
      )}
      {hook && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Webhook details (Meta app me paste karein)</p>
          <CopyRow label="Callback URL (WhatsApp)" value={hook.callbackUrl} />
          <CopyRow label="Callback URL (Facebook Page leads + Messenger + Instagram)" value={hook.callbackUrl.replace("/api/webhooks/whatsapp", "/api/webhooks/facebook-leads")} />
          <CopyRow label="Verify token (dono ke liye same)" value={hook.verifyToken} />
          <p className="muted text-xs">
            {hook.webhookVerifiedAt ? `Webhook verified · ${new Date(hook.webhookVerifiedAt).toLocaleString()}` : "Webhook abhi verify nahi hua."}{" "}
            <Link href="/api-setup" className="text-emerald hover:underline">Poori step-by-step guide dekhein →</Link>
          </p>
        </div>
      )}
    </div>
  );
}
