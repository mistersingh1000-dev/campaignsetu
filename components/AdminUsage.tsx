"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";

const CATS = ["marketing", "utility", "authentication", "service"] as const;

type Row = {
  userId: string;
  total: Record<string, number>;
  billable: Record<string, number>;
  metaCost: number;
  customerCharge: number;
  margin: number;
};
type Data = {
  month: string;
  rates: { currency: string; base: Record<string, number>; markupPercent: number; updatedAt: string | null; updatedBy: string | null };
  customerRates: Record<string, number>;
  customers: Row[];
  totals: { metaCost: number; customerCharge: number; margin: number };
};

export default function AdminUsage() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (m: string) => {
    setError("");
    try {
      const r = await fetch(`/api/admin/usage?month=${encodeURIComponent(m)}`, { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || "Unable to load usage.");
      setData(d);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    void load(month);
  }, [month, load]);

  const money = (n: number) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency: data?.rates.currency || "INR", maximumFractionDigits: 2 }).format(n);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const base: Record<string, number> = {};
    for (const c of CATS) base[c] = Number(f.get(c));
    setSaving(true);
    setNotice("");
    try {
      const r = await fetch("/api/admin/usage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base, markupPercent: Number(f.get("markupPercent")), currency: "INR" }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || "Unable to save rates.");
      setNotice("Rates saved.");
      await load(month);
    } catch (e: any) {
      setNotice(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">WhatsApp message usage &amp; billing</h1>
          <p className="muted mt-1 text-sm">Per-customer message counts from Meta webhooks, Meta cost and your margin.</p>
        </div>
        <label className="text-sm">
          Month
          <input type="month" className="input ml-2" value={month} onChange={(e) => setMonth(e.target.value)} />
        </label>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-400 p-3">{error}</p>}
      {data && (
        <>
          <section className="grid gap-3 sm:grid-cols-3">
            <p className="rounded-xl bg-slate-500/10 p-4"><strong className="text-xl">{money(data.totals.metaCost)}</strong><span className="block text-sm">Meta cost</span></p>
            <p className="rounded-xl bg-emerald/10 p-4"><strong className="text-xl">{money(data.totals.customerCharge)}</strong><span className="block text-sm">Charge to customers</span></p>
            <p className="rounded-xl bg-emerald-500/10 p-4"><strong className="text-xl">{money(data.totals.margin)}</strong><span className="block text-sm">Your margin</span></p>
          </section>

          <section className="overflow-x-auto rounded-2xl border p-5 dark:border-white/15">
            <h2 className="text-lg font-bold">Customers · {data.month}</h2>
            {data.customers.length === 0 ? (
              <p className="muted py-4 text-sm">No metered messages for this month yet.</p>
            ) : (
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="py-2 pr-4">Customer</th>
                    {CATS.map((c) => <th key={c} className="py-2 pr-4 capitalize">{c}</th>)}
                    <th className="py-2 pr-4">Meta cost</th>
                    <th className="py-2 pr-4">Charge</th>
                    <th className="py-2">Margin</th>
                  </tr>
                </thead>
                <tbody>
                  {data.customers.map((c) => (
                    <tr key={c.userId} className="border-t dark:border-white/10">
                      <td className="py-2 pr-4 font-mono text-xs">{c.userId}</td>
                      {CATS.map((k) => (
                        <td key={k} className="py-2 pr-4">{c.total[k] || 0}<span className="muted text-xs"> ({c.billable[k] || 0} paid)</span></td>
                      ))}
                      <td className="py-2 pr-4">{money(c.metaCost)}</td>
                      <td className="py-2 pr-4 font-semibold">{money(c.customerCharge)}</td>
                      <td className="py-2">{money(c.margin)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <form onSubmit={save} className="space-y-4 rounded-2xl border p-5 dark:border-white/15">
            <h2 className="text-lg font-bold">Rates</h2>
            <p className="muted text-sm">
              Enter Meta&apos;s current India price per chargeable message (check Meta&apos;s rate card, prices change). Customers see base + margin.
              {data.rates.updatedAt ? ` Last saved ${new Date(data.rates.updatedAt).toLocaleString()} by ${data.rates.updatedBy}.` : " Default values are in use, please verify and save."}
            </p>
            <div className="grid gap-3 sm:grid-cols-5">
              {CATS.map((c) => (
                <label key={c} className="text-sm capitalize">
                  {c} (₹)
                  <input className="input mt-1 w-full" name={c} type="number" step="0.0001" min="0" defaultValue={data.rates.base[c]} key={`${c}-${data.rates.updatedAt}`} />
                  <span className="muted block text-xs">Customer: {money(data.customerRates[c] || 0)}</span>
                </label>
              ))}
              <label className="text-sm">
                Margin %
                <input className="input mt-1 w-full" name="markupPercent" type="number" step="1" min="0" max="500" defaultValue={data.rates.markupPercent} key={`m-${data.rates.updatedAt}`} />
              </label>
            </div>
            <button className="btn-primary" disabled={saving}>{saving ? "Saving…" : "Save rates"}</button>
            {notice && <p className="text-sm">{notice}</p>}
          </form>
        </>
      )}
    </div>
  );
}
