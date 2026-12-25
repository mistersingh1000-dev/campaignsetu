"use client";

import Link from "next/link";
import { useState } from "react";
import { api, ghostButton, hintClass, inputClass, PlatformMark, postAccounts, primaryButton, Problem, type AccountsInfo } from "./shared";

/** Facebook and Instagram through the customer's own token, YouTube through Google sign-in. */
export default function Accounts({ info, onChange }: { info: AccountsInfo; onChange: () => Promise<void> }) {
  const [token, setToken] = useState("");
  const [paste, setPaste] = useState(!info.canReuseToken);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const accounts = postAccounts(info);
  const meta = accounts.some((a) => a.platform === "facebook");

  async function run(what: string, work: () => Promise<unknown>) {
    setBusy(what);
    setError("");
    try {
      await work();
      await onChange();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="dash-card divide-y divide-slate-200 dark:divide-white/10">
      {accounts.length > 0 && (
        <ul className="px-4 py-2">
          {accounts.map((a) => (
            <li key={a.id} className="flex min-h-[48px] items-center gap-3">
              <PlatformMark platform={a.platform} />
              <span className="min-w-0 flex-1 truncate font-medium">{a.username ? `@${a.username}` : a.accountName}</span>
              <button type="button" className="min-h-[44px] px-2 text-sm font-semibold text-red-600 dark:text-red-300" disabled={busy !== ""} onClick={() => void run(a.id, () => (a.id === "youtube" ? api("youtube", "DELETE") : api(`accounts?id=${encodeURIComponent(a.id)}`, "DELETE")))}>Hatayein</button>
            </li>
          ))}
        </ul>
      )}
      <details open={!meta} className="group p-4">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-3 font-semibold [&::-webkit-details-marker]:hidden">
          <PlatformMark platform="facebook" /><PlatformMark platform="instagram" /> {meta ? "Facebook / Instagram dobara jodein" : "Facebook aur Instagram jodein"}
        </summary>
        <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); void run("meta", async () => { await api("accounts", "POST", { token }); setToken(""); }); }}>
          {paste ? (
            <label className="block text-sm font-medium">Permanent token
              <input className={inputClass} type="password" autoComplete="off" required placeholder="EAA…" value={token} onChange={(e) => setToken(e.target.value)} />
            </label>
          ) : (
            <p className={hintClass}>Channels ya Ad Maker me diya hua token yahan bhi chal sakta hai. <button type="button" className="font-semibold text-emerald-700 underline dark:text-emerald-300" onClick={() => setPaste(true)}>Naya token paste karein</button></p>
          )}
          <button className={`${primaryButton} w-full`} disabled={busy !== ""}>{busy === "meta" ? "Meta se check ho raha hai…" : "Page aur Instagram jodein"}</button>
          <p className={hintClass}>Token kaise banega: <Link href="/api-setup#social" className="font-semibold text-emerald-700 underline dark:text-emerald-300">guide Part 8</Link>. Instagram account Professional (Business ya Creator) ho aur Facebook Page se juda ho.</p>
        </form>
      </details>
      {!info.youtube.connected && (
        <div className="space-y-3 p-4">
          <p className="flex items-center gap-3 font-semibold"><PlatformMark platform="youtube" /> YouTube</p>
          {info.youtube.available
            ? <a href="/api/google/authorize?product=youtube&next=/dashboard/social" className={`${ghostButton} w-full`}>{info.youtube.needsReconnect ? "YouTube se dobara sign in karein" : "Google se sign in karke YouTube jodein"}</a>
            : <p className={hintClass}>YouTube upload jald chalu hoga.</p>}
        </div>
      )}
      {error && <div className="p-4"><Problem>{error}</Problem></div>}
    </div>
  );
}
