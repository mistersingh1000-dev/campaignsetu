"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon, type IconName } from "./Icons";
import { defaultSettings, getPipeline, type CrmSettings } from "@/lib/crm-settings";
import type { Lead } from "@/lib/crm-db";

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

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Kpi({ label, value, hint, icon, tone = "slate", href }: { label: string; value: React.ReactNode; hint?: string; icon: IconName; tone?: "emerald" | "sky" | "amber" | "violet" | "slate"; href?: string }) {
  const I = Icon[icon];
  const tones: Record<string, string> = {
    emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300",
    sky: "bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300",
    amber: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300",
    violet: "bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300",
    slate: "bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300",
  };
  const body = (
    <div className="dash-card h-full p-5 transition hover:border-slate-300 dark:hover:border-white/20">
      <div className="flex items-start justify-between">
        <p className="text-[13px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${tones[tone]}`}>
          <I className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-[28px] font-bold leading-none tracking-tight tabular-nums">{value}</p>
      {hint && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export default function DashboardOverview() {
  const [a, setA] = useState<Analytics | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [settings, setSettings] = useState<CrmSettings>(defaultSettings);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      fetch("/api/dashboard/analytics", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/crm/leads", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/crm/settings", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/auth/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ]).then(([an, ld, st, me]) => {
      if (an.status === "fulfilled" && an.value?.analytics) setA(an.value.analytics);
      if (ld.status === "fulfilled" && Array.isArray(ld.value?.leads)) setLeads(ld.value.leads);
      if (st.status === "fulfilled" && st.value?.settings) setSettings(st.value.settings);
      if (me.status === "fulfilled" && me.value?.name) setName(String(me.value.name).split(" ")[0]);
      setLoading(false);
    });
  }, []);

  const pipeline = getPipeline(settings);
  const outcome = (id: string) => pipeline.find((p) => p.id === id)?.outcome || "open";

  const stats = useMemo(() => {
    const now = new Date().toISOString();
    const open = leads.filter((l) => outcome(l.stage) === "open");
    const won = leads.filter((l) => outcome(l.stage) === "won");
    const due = open.filter((l) => !l.followUpDone && l.followUpAt && l.followUpAt <= now);
    const weekAgo = Date.now() - 7 * 86400000;
    const newThisWeek = leads.filter((l) => new Date(l.createdAt).getTime() >= weekAgo).length;
    const closed = leads.filter((l) => outcome(l.stage) !== "open").length;
    return {
      open,
      due,
      newThisWeek,
      pipelineValue: open.reduce((n, l) => n + (l.value || 0), 0),
      wonValue: won.reduce((n, l) => n + (l.value || 0), 0),
      winRate: closed ? Math.round((won.length / closed) * 100) : null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, settings]);

  const byStage = pipeline.map((p) => ({ ...p, count: leads.filter((l) => l.stage === p.id).length }));
  const maxStage = Math.max(1, ...byStage.map((s) => s.count));

  const recent = [...leads].sort((x, y) => (y.createdAt || "").localeCompare(x.createdAt || "")).slice(0, 6);

  const checklist = [
    { label: "Connect WhatsApp number", done: Boolean(a?.connectedToWhatsApp), href: "/dashboard/channels" },
    { label: "Add or import contacts", done: (a?.totalContacts || 0) > 0, href: "/dashboard/contacts" },
    { label: "Capture your first lead", done: leads.length > 0, href: "/dashboard/lead-crm" },
    { label: "Create a Facebook or Instagram ad", done: false, href: "/dashboard/ad-maker" },
    { label: "Set up a chatbot rule", done: false, href: "/dashboard/automations" },
  ];
  const doneCount = checklist.filter((c) => c.done).length;

  const sk = (w = "w-16") => <span className={`inline-block h-7 ${w} animate-pulse rounded bg-slate-200 dark:bg-white/10`} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight md:text-[28px]">
            {greeting()}{name ? `, ${name}` : ""} 👋
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Here is what is happening across your leads and conversations.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/chat" className="dash-btn-ghost"><Icon.inbox className="h-4 w-4" /> Open inbox</Link>
          <Link href="/dashboard/campaigns" className="dash-btn-ghost"><Icon.send className="h-4 w-4" /> New campaign</Link>
          <Link href="/dashboard/lead-crm?new=1" className="dash-btn-primary"><span className="text-base leading-none">+</span> Add lead</Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Open pipeline" icon="rocket" tone="emerald" href="/dashboard/lead-crm" value={loading ? (sk("w-24")) : inr(stats.pipelineValue)} hint={loading ? undefined : `${stats.open.length} open deals`} />
        <Kpi label="New leads (7 days)" icon="spark" tone="sky" href="/dashboard/lead-crm" value={loading ? (sk()) : stats.newThisWeek} hint={loading ? undefined : `${leads.length} leads loaded`} />
        <Kpi label="Follow-ups due" icon="bolt" tone="amber" href="/dashboard/lead-crm" value={loading ? (sk()) : stats.due.length} hint={stats.due.length ? "Needs attention today" : "You're all caught up"} />
        <Kpi label="Won revenue" icon="chart" tone="violet" value={loading ? (sk("w-24")) : inr(stats.wonValue)} hint={stats.winRate === null ? "No closed deals yet" : `${stats.winRate}% win rate`} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Conversations" icon="inbox" href="/dashboard/chat" value={a ? a.totalConversations : loading ? (sk()) : "—"} hint={a ? `${a.unreadConversations} unread` : undefined} />
        <Kpi label="Contacts" icon="link" href="/dashboard/contacts" value={a ? a.totalContacts : loading ? (sk()) : "—"} />
        <Kpi label="Messages" icon="doubleTick" href="/dashboard/analytics" value={a ? a.totalMessages : loading ? (sk()) : "—"} />
        <Kpi
          label="Plan"
          icon="shield"
          href="/dashboard/subscription"
          value={a ? <span className="capitalize">{a.plan}</span> : loading ? (sk()) : "—"}
          hint={a ? (a.plan === "trial" || a.trialDaysLeft > 0 ? `${a.trialDaysLeft} trial days left` : undefined) : undefined}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="dash-card p-5 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Pipeline by stage</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">How your leads are spread across the sales funnel</p>
            </div>
            <Link href="/dashboard/lead-crm" className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-300">View board →</Link>
          </div>
          <div className="mt-5 space-y-3">
            {byStage.map((s) => (
              <div key={s.id} className="grid grid-cols-[110px_1fr_36px] items-center gap-3 text-sm">
                <span className="truncate text-slate-600 dark:text-slate-300">{s.label}</span>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(s.count / maxStage) * 100}%`, background: s.color }} />
                </div>
                <span className="text-right font-semibold tabular-nums">{s.count}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="dash-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Getting started</h2>
            <span className="text-xs font-semibold text-slate-500">{doneCount}/{checklist.length}</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
          </div>
          <ul className="mt-4 space-y-1">
            {checklist.map((c) => (
              <li key={c.label}>
                <Link href={c.href} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-slate-50 dark:hover:bg-white/5">
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${c.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 dark:border-white/20"}`}>
                    {c.done && <Icon.check className="h-3 w-3" />}
                  </span>
                  <span className={c.done ? "text-slate-400 line-through" : ""}>{c.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="dash-card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-white/5">
            <h2 className="font-semibold">Recent leads</h2>
            <Link href="/dashboard/lead-crm" className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-300">All leads →</Link>
          </div>
          {recent.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium">No leads yet</p>
              <p className="mt-1 text-xs text-slate-500">Add a lead manually or connect Facebook Lead Ads to start filling your pipeline.</p>
              <Link href="/dashboard/lead-crm?new=1" className="dash-btn-primary mt-4">+ Add first lead</Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/5">
              {recent.map((l) => {
                const st = pipeline.find((p) => p.id === l.stage);
                return (
                  <li key={l.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 dark:bg-white/5 dark:text-slate-300">
                      {(l.name || "?").slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{l.name}</p>
                      <p className="truncate text-xs text-slate-500">{l.phone || l.email} · {l.source}</p>
                    </div>
                    {l.intelligence?.priority && (
                      <span className={`hidden rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline ${l.intelligence.priority === "Hot" ? "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300" : l.intelligence.priority === "Warm" ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300" : "bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300"}`}>
                        {l.intelligence.priority}
                      </span>
                    )}
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: (st?.color || "#64748b") + "22", color: `color-mix(in srgb, ${st?.color || "#64748b"} 50%, var(--text))` }}>
                      {st?.label || l.stage}
                    </span>
                    <span className="hidden w-20 text-right text-sm font-semibold tabular-nums md:block">{l.value ? inr(l.value) : "—"}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="dash-card p-5">
          <h2 className="font-semibold">Due follow-ups</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Open leads whose follow-up time has passed</p>
          {stats.due.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10">
              Nothing overdue 🎉
            </div>
          ) : (
            <ul className="mt-4 space-y-2">
              {stats.due.slice(0, 6).map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 rounded-lg bg-amber-50/60 px-3 py-2 text-sm dark:bg-amber-500/5">
                  <span className="min-w-0 truncate font-medium">{l.name}</span>
                  <span className="shrink-0 text-xs text-amber-700 dark:text-amber-300">
                    {l.followUpAt ? new Date(l.followUpAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
