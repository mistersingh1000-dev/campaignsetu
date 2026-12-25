"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./Icons";
import ThemeToggle from "./ThemeToggle";

type Me = {
  authenticated?: boolean;
  name?: string;
  email?: string;
  connected?: boolean;
  accessStatus?: string;
};

type Item = {
  label: string;
  href: string;
  icon: keyof typeof Icon;
};

type Group = { title: string; items: Item[] };

const groups: Group[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: "chart" },
      { label: "Analytics", href: "/dashboard/analytics", icon: "report" },
    ],
  },
  {
    title: "Sales CRM",
    items: [
      { label: "Lead CRM", href: "/dashboard/lead-crm", icon: "rocket" },
      { label: "Contacts", href: "/dashboard/contacts", icon: "link" },
      { label: "Leads & Commerce", href: "/dashboard/commerce", icon: "spark" },
      { label: "Lead Source & QR", href: "/dashboard/lead-source", icon: "webhook" },
    ],
  },
  {
    title: "Messaging",
    items: [
      { label: "Inbox", href: "/dashboard/chat", icon: "inbox" },
      { label: "Campaigns", href: "/dashboard/campaigns", icon: "send" },
      { label: "Templates", href: "/dashboard/templates", icon: "doubleTick" },
      { label: "Automation", href: "/dashboard/automations", icon: "bolt" },
      { label: "AI Chatbot", href: "/dashboard/ai-chatbot", icon: "bot" },
    ],
  },
  {
    title: "Growth",
    items: [
      { label: "Ad Maker", href: "/dashboard/ad-maker", icon: "facebook" },
      { label: "Google Ads", href: "/dashboard/google-ads", icon: "search" },
      { label: "YouTube Ads", href: "/dashboard/youtube-ads", icon: "play" },
      { label: "Google Maps", href: "/dashboard/google-maps", icon: "pin" },
      { label: "Website Maker", href: "/dashboard/website-maker", icon: "globe" },
      { label: "App Maker", href: "/dashboard/app-maker", icon: "phone" },
      { label: "AI Video", href: "/dashboard/ai-video", icon: "play" },
      { label: "Prompt Maker", href: "/dashboard/prompt-maker", icon: "spark" },
      { label: "Social Media Manager", href: "/dashboard/social", icon: "send" },
      { label: "Media Library", href: "/dashboard/media", icon: "report" },
      { label: "Save Money", href: "/dashboard/save-money", icon: "shield" },
    ],
  },
  {
    title: "Workspace",
    items: [
      { label: "Channels", href: "/dashboard/channels", icon: "whatsapp" },
      { label: "Add-ons & Connections", href: "/dashboard/add-ons", icon: "link" },
      { label: "Subscription & Plans", href: "/dashboard/subscription", icon: "shield" },
      { label: "Message Usage & Billing", href: "/dashboard/usage", icon: "report" },
      { label: "Support Tickets", href: "/dashboard/support", icon: "bot" },
      { label: "Settings", href: "/dashboard/settings", icon: "key" },
    ],
  },
];

const allItems = groups.flatMap((g) => g.items);

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/dashboard";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [ui, setUi] = useState<"1" | "2">("1");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("crm_ui");
      if (saved === "2") setUi("2");
    } catch {}
  }, []);

  const chooseUi = (v: "1" | "2") => {
    setUi(v);
    try {
      localStorage.setItem("crm_ui", v);
    } catch {}
  };
  const light = ui === "2";

  useEffect(() => {
    setOpen(false);
    setProfileOpen(false);
    setQuery("");
  }, [pathname]);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setMe(data))
      .catch(() => setMe(null));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.innerWidth < 1024) setOpen(true);
        setTimeout(() => searchRef.current?.focus(), 50);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const initials = useMemo(() => {
    const source = (me?.name || me?.email || "User").trim();
    const parts = source.split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] || "U") + (parts[1]?.[0] || "")).toUpperCase();
  }, [me]);

  const current = useMemo(() => {
    const matches = allItems.filter((i) => isActive(pathname, i.href));
    return matches.sort((a, b) => b.href.length - a.href.length)[0];
  }, [pathname]);
  const currentGroup = groups.find((g) => current && g.items.includes(current));

  const q = query.trim().toLowerCase();
  const filtered = groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !q || i.label.toLowerCase().includes(q)) }))
    .filter((g) => g.items.length > 0);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  };

  const onSearchKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      const first = filtered[0]?.items[0];
      if (first) router.push(first.href);
    }
    if (e.key === "Escape") setQuery("");
  };

  const nav = (
    <div className={`flex h-full flex-col ${light ? "border-r border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-surface dark:text-slate-300" : "on-dark bg-[var(--sidebar)] text-slate-300"}`}>
      <div className="flex items-center gap-3 px-5 pb-4 pt-5">
        <span className={`grid h-10 w-10 place-items-center rounded-xl text-white shadow-lg ${light ? "bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-emerald-500/30" : "bg-gradient-to-br from-[#25D366] to-[#0f9d58] shadow-emerald-900/40"}`}>
          <Icon.whatsapp className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className={`font-display text-[15px] font-bold leading-tight ${light ? "text-slate-900 dark:text-white" : "text-white"}`}>Las Media Agency</p>
          <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">CRM · Messaging</p>
        </div>
      </div>

      <div className="px-4">
        <label className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${light ? "border-slate-200 bg-slate-50 focus-within:border-emerald-400 dark:border-white/10 dark:bg-white/5" : "border-white/10 bg-white/[0.04] focus-within:border-emerald/60"}`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-slate-500" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={searchRef}
            aria-label="Search menu"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKey}
            placeholder="Search menu…"
            className={`w-full bg-transparent text-sm outline-none placeholder:text-slate-500 ${light ? "text-slate-900 dark:text-white" : "text-white"}`}
          />
          <kbd className="hidden rounded border border-white/10 px-1.5 text-[10px] text-slate-500 lg:block">Ctrl K</kbd>
        </label>
      </div>

      <nav className="mt-4 flex-1 overflow-y-auto px-3 pb-4" aria-label="Dashboard">
        {filtered.length === 0 && <p className="px-3 py-2 text-sm text-slate-500">No menu found</p>}
        {filtered.map((group) => (
          <div key={group.title} className="mb-4">
            <p className="px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-slate-500">{group.title}</p>
            {group.items.map((item) => {
              const active = current?.href === item.href;
              const I = Icon[item.icon];
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`group relative mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition ${
                    light
                      ? active
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                      : active
                        ? "bg-white/[0.08] text-white"
                        : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  {active && <span className={`absolute inset-y-1.5 left-0 w-[3px] rounded-r ${light ? "bg-emerald-600" : "bg-[#25D366]"}`} />}
                  <I className={`h-[18px] w-[18px] shrink-0 ${active ? (light ? "text-emerald-600 dark:text-emerald-300" : "text-[#25D366]") : light ? "text-slate-400 group-hover:text-slate-600" : "text-slate-500 group-hover:text-slate-300"}`} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className={`mx-3 mb-3 rounded-xl border p-3 ${light ? "border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5" : "border-white/10 bg-white/[0.03]"}`}>
        <div className="flex items-center gap-2 text-xs">
          <span className={`h-2 w-2 rounded-full ${me?.connected ? "bg-[#25D366]" : "bg-amber-400"}`} />
          <span className={`font-medium ${light ? "text-slate-700 dark:text-slate-300" : "text-slate-300"}`}>{me?.connected ? "WhatsApp connected" : "WhatsApp not connected"}</span>
        </div>
        {!me?.connected && (
          <Link href="/dashboard/channels" className="mt-2 block text-xs font-semibold text-emerald hover:underline">
            Connect number →
          </Link>
        )}
      </div>

      <div className={`relative border-t p-3 ${light ? "border-slate-200 dark:border-white/10" : "border-white/10"}`}>
        {profileOpen && (
          <div className="absolute bottom-[70px] left-3 right-3 overflow-hidden on-dark rounded-xl border border-white/10 bg-[var(--sidebar-menu)] py-1 shadow-2xl">
            <Link href="/dashboard/profile" className="block px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5">Profile</Link>
            <Link href="/dashboard/company" className="block px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5">Company profile</Link>
            <Link href="/dashboard/subscription" className="block px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5">Billing & plan</Link>
            <button onClick={logout} className="block w-full px-4 py-2.5 text-left text-sm text-red-400 hover:bg-red-500/10">Log out</button>
          </div>
        )}
        <button
          onClick={() => setProfileOpen((v) => !v)}
          aria-expanded={profileOpen}
          className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left ${light ? "hover:bg-slate-50 dark:hover:bg-white/5" : "hover:bg-white/5"}`}
        >
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold ${light ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200" : "bg-gradient-to-br from-emerald-400/30 to-teal-400/30 text-white"}`}>{initials}</span>
          <span className="min-w-0 flex-1">
            <span className={`block truncate text-sm font-semibold ${light ? "text-slate-900 dark:text-white" : "text-white"}`}>{me?.name || "My account"}</span>
            <span className="block truncate text-xs text-slate-500">{me?.email || "Signed in"}</span>
          </span>
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="m7 15 5-5 5 5" />
          </svg>
        </button>
      </div>
    </div>
  );

  return (
    <div data-ui={ui} className="dash min-h-screen bg-page text-slate-900 dark:text-slate-100">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] lg:block">{nav}</aside>

      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" />
          <aside className="relative h-full w-[84%] max-w-[300px] shadow-2xl">{nav}</aside>
        </div>
      )}

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md md:px-6 dark:border-white/10 dark:bg-surface/85">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 lg:hidden dark:border-white/10"
              aria-label="Open dashboard menu"
            >
              <Icon.menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="hidden text-slate-400 sm:inline">{currentGroup?.title || "Workspace"}</span>
              <span className="hidden text-slate-300 sm:inline dark:text-slate-600">/</span>
              <span className="truncate font-semibold">{current?.label || "Dashboard"}</span>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/lead-crm"
              className="hidden items-center gap-1.5 rounded-lg bg-emerald px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-95 sm:inline-flex"
            >
              <span className="text-sm leading-none">+</span> New lead
            </Link>
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium md:inline-flex ${
                me?.connected
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${me?.connected ? "bg-emerald-500" : "bg-amber-500"}`} />
              {me?.connected ? "Connected" : "Not connected"}
            </span>
            <ThemeToggle />
          </div>
        </header>
        <main className="min-h-[calc(100vh-3.5rem)]">{children}</main>
      </div>

      {/* The ad, listing, website, app, prompt, video and post screens and the inbox keep their own controls at the bottom of the screen. */}
      {!/^\/dashboard\/(ad-maker|google-ads|youtube-ads|google-maps|website-maker|app-maker|prompt-maker|ai-video|social)\/.|^\/dashboard\/chat$/.test(pathname) && <div className="fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-1 rounded-full border border-slate-200 bg-white/95 p-1 text-xs font-semibold shadow-xl backdrop-blur lg:left-[calc(50%+130px)] dark:border-white/10 dark:bg-surface/95">
        <span className="px-2 text-slate-500">Design:</span>
        {(["1", "2"] as const).map((v) => (
          <button
            key={v}
            onClick={() => chooseUi(v)}
            aria-pressed={ui === v}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 transition ${ui === v ? "bg-emerald text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"}`}
          >
            CRM {v}
          </button>
        ))}
      </div>}
    </div>
  );
}
