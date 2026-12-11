"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon, type IconName } from "./Icons";

type Analytics = {
  totalConversations: number;
  totalContacts: number;
  totalMessages: number;
  unreadConversations: number;
  trialDaysLeft: number;
  plan: string;
  connectedToWhatsApp: boolean;
  activationPending?: boolean;
};

function Stat({ label, value, icon, accent, foot }: { label: string; value: React.ReactNode; icon: IconName; accent: string; foot?: React.ReactNode }) {
  const I = Icon[icon];
  return (
    <div className="dash-card p-5">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${accent}`}>
          <I className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-[28px] font-bold leading-none tracking-tight tabular-nums">{value}</p>
      {foot && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{foot}</p>}
    </div>
  );
}

export default function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/dashboard/analytics", { cache: "no-store" });
        const data = await res.json();
        if (res.ok) setAnalytics(data.analytics);
        else setError(data.error === "not_authenticated" ? "Please log in to see analytics." : "Analytics could not be loaded.");
      } catch {
        setError("Analytics could not be loaded.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="dash-card h-[116px] animate-pulse p-5">
            <div className="h-3 w-24 rounded bg-slate-200 dark:bg-white/10" />
            <div className="mt-5 h-7 w-16 rounded bg-slate-200 dark:bg-white/10" />
          </div>
        ))}
      </div>
    );
  }

  if (!analytics) {
    return <div className="dash-card p-6 text-sm text-slate-500">{error || "No analytics available yet."}</div>;
  }

  const a = analytics;
  const perConversation = a.totalConversations ? (a.totalMessages / a.totalConversations).toFixed(1) : "0";
  const unreadShare = a.totalConversations ? Math.round((a.unreadConversations / a.totalConversations) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Conversations" value={a.totalConversations} icon="inbox" accent="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300" foot={`${perConversation} messages per conversation`} />
        <Stat label="Contacts" value={a.totalContacts} icon="link" accent="bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300" />
        <Stat label="Messages" value={a.totalMessages} icon="doubleTick" accent="bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300" />
        <Stat
          label="Unread conversations"
          value={<span className={a.unreadConversations > 0 ? "text-amber-600 dark:text-amber-300" : ""}>{a.unreadConversations}</span>}
          icon="bolt"
          accent="bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300"
          foot={a.unreadConversations > 0 ? <Link href="/dashboard/chat" className="font-semibold text-amber-700 hover:underline dark:text-amber-300">{unreadShare}% of inbox · reply now →</Link> : "Inbox zero"}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="dash-card p-5">
          <p className="text-[13px] font-medium text-slate-500 dark:text-slate-400">WhatsApp status</p>
          <div className="mt-3 flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${a.connectedToWhatsApp ? "bg-emerald-500" : a.activationPending ? "bg-amber-500" : "bg-slate-400"}`} />
            <p className="text-lg font-bold">{a.connectedToWhatsApp ? "Connected" : a.activationPending ? "Activation pending" : "Not connected"}</p>
          </div>
          {!a.connectedToWhatsApp && (
            <Link href="/dashboard/channels" className="dash-btn-ghost mt-4">Connect number</Link>
          )}
        </div>
        <div className="dash-card p-5">
          <p className="text-[13px] font-medium text-slate-500 dark:text-slate-400">Current plan</p>
          <p className="mt-3 text-lg font-bold capitalize">{a.plan}</p>
          <Link href="/dashboard/subscription" className="mt-4 inline-block text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-300">Manage plan →</Link>
        </div>
        <div className="dash-card p-5">
          <p className="text-[13px] font-medium text-slate-500 dark:text-slate-400">Trial days left</p>
          <p className={`mt-3 text-[28px] font-bold leading-none tabular-nums ${a.trialDaysLeft <= 3 ? "text-orange-500" : ""}`}>{a.trialDaysLeft}</p>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
            <div className={`h-full rounded-full ${a.trialDaysLeft <= 3 ? "bg-orange-500" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, (a.trialDaysLeft / 7) * 100)}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
