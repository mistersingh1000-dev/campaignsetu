"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Accounts from "./Accounts";
import PostList from "./PostList";
import { api, hintClass, PlatformMark, primaryButton, Problem, Section, type AccountsInfo, type Post } from "./shared";

const GOOGLE: Record<string, string> = {
  cancelled: "YouTube sign in cancel ho gaya.",
  error: "YouTube nahi juda. Dobara try karein.",
  missing_permission: "Google ki screen par YouTube ki dono permissions tick karni hain. Dobara sign in karein.",
  not_configured: "YouTube abhi site par chalu nahi hua hai.",
};
const BULK = [["facebook", "Facebook bulk upload"], ["instagram", "Instagram bulk upload"], ["youtube", "YouTube bulk upload"]] as const;

export default function SocialHome({ google }: { google?: string }) {
  const [info, setInfo] = useState<AccountsInfo | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [error, setError] = useState("");
  const loadAccounts = useCallback(() => api<AccountsInfo>("accounts").then(setInfo), []);
  const loadPosts = useCallback(() => api<{ posts: Post[] }>("posts").then((d) => setPosts(d.posts)), []);
  const enabled = info?.socialEnabled;

  useEffect(() => { loadAccounts().catch((e) => setError(e.message)); }, [loadAccounts]);
  useEffect(() => { if (enabled) loadPosts().catch((e) => setError(e.message)); }, [enabled, loadPosts]);
  const moving = posts.some((p) => p.status === "publishing");
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => void loadPosts().catch(() => {}), 10_000);
    return () => clearInterval(timer);
  }, [moving, loadPosts]);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-8 px-4 pb-24 pt-6">
      <header>
        <h1 className="font-display text-2xl font-bold">Social media manager</h1>
        <p className={`mt-2 ${hintClass}`}>Post, photo, reel aur story yahin se Facebook, Instagram aur YouTube par daalein. Abhi post karein ya time chun kar schedule karein.</p>
      </header>
      {google && GOOGLE[google] && <Problem>{GOOGLE[google]}</Problem>}
      {error && <Problem>{error}</Problem>}
      {!info && !error && <p className={hintClass}>Load ho raha hai…</p>}
      {info && !enabled && <Problem>Social media plan aapke account par chalu nahi hai. <Link href="/dashboard/support" className="font-semibold underline">Support se baat karein</Link>.</Problem>}
      {info && enabled && (
        <>
          {!info.storageReady && <Problem>Video storage abhi set nahi hui hai, isliye Facebook aur Instagram par photo ya video nahi jaayenge.</Problem>}
          <div className="space-y-3">
            <Link href="/dashboard/social/new" className={`${primaryButton} w-full`}>Nayi post banayein</Link>
            <div className="dash-card divide-y divide-slate-200 dark:divide-white/10">
              {BULK.map(([to, label]) => (
                <Link key={to} href={`/dashboard/social/bulk?to=${to}`} className="flex min-h-[56px] items-center gap-3 px-4 font-semibold">
                  <PlatformMark platform={to} /><span className="flex-1">{label}</span><span aria-hidden>→</span>
                </Link>
              ))}
            </div>
          </div>
          <Section title="Accounts"><Accounts info={info} onChange={loadAccounts} /></Section>
          <Section title="Aapki posts"><PostList posts={posts} onChange={loadPosts} /></Section>
        </>
      )}
    </div>
  );
}
