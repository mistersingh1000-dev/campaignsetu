"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

const CATS = ["marketing", "utility", "authentication", "service"] as const;
const LABEL: Record<string, string> = {
  marketing: "Marketing",
  utility: "Utility",
  authentication: "Authentication",
  service: "Service (customer replies)",
};

type Month = {
  month: string;
  total: Record<string, number>;
  billable: Record<string, number>;
  estimatedCharge: number;
};

function monthName(m: string) {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
}

export default function MessageUsage() {
  const [data, setData] = useState<{ currency: string; pricePerMessage: Record<string, number>; months: Month[] } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/dashboard/usage", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.error || "Unable to load usage.");
        setData(d);
      })
      .catch((e) => setError(e.message));
  }, []);

  const money = (n: number) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency: data?.currency || "INR", maximumFractionDigits: 2 }).format(n);

  const current = data?.months[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Message usage &amp; billing</h1>
        <p className="muted mt-1 text-sm">
          WhatsApp charges per delivered template message. Replies inside the 24-hour customer service window are free.
        </p>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-400 p-3">{error}</p>}
      {!data && !error && <p className="muted">Loading usage…</p>}
      {current && (
        <section className="rounded-2xl border p-5 dark:border-white/15">
          <h2 className="text-lg font-bold">This month · {monthName(current.month)}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {CATS.map((c) => (
              <p key={c} className="rounded-xl bg-emerald/10 p-4">
                <strong className="text-xl">{current.total[c] || 0}</strong>
                <span className="block text-sm">{LABEL[c]}</span>
                <span className="muted block text-xs">{current.billable[c] || 0} chargeable</span>
              </p>
            ))}
            <p className="rounded-xl bg-emerald-500/10 p-4">
              <strong className="text-xl">{money(current.estimatedCharge)}</strong>
              <span className="block text-sm">Estimated charge</span>
            </p>
          </div>
        </section>
      )}
      {data && (
        <section className="rounded-2xl border p-5 dark:border-white/15">
          <h2 className="text-lg font-bold">Price per chargeable message</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            {CATS.map((c) => (
              <p key={c} className="text-sm">
                {LABEL[c]}: <strong>{money(data.pricePerMessage[c] || 0)}</strong>
              </p>
            ))}
          </div>
        </section>
      )}
      {data && (
        <section className="overflow-x-auto rounded-2xl border p-5 dark:border-white/15">
          <h2 className="text-lg font-bold">Last 6 months</h2>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-left">
                <th className="py-2 pr-4">Month</th>
                {CATS.map((c) => <th key={c} className="py-2 pr-4">{LABEL[c]}</th>)}
                <th className="py-2">Estimated charge</th>
              </tr>
            </thead>
            <tbody>
              {data.months.map((m) => (
                <tr key={m.month} className="border-t dark:border-white/10">
                  <td className="py-2 pr-4">{monthName(m.month)}</td>
                  {CATS.map((c) => <td key={c} className="py-2 pr-4">{m.total[c] || 0}</td>)}
                  <td className="py-2 font-semibold">{money(m.estimatedCharge)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted mt-3 text-xs">
            Counts update from Meta&apos;s delivery reports. Final invoice may differ slightly from this estimate.
          </p>
        </section>
      )}
      <Link href="/dashboard/support" className="text-sm underline">Billing question? Raise a ticket →</Link>
    </div>
  );
}
