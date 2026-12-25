"use client";

import { useEffect, useState } from "react";
import { AI_PROVIDERS, aiProvider, type AiProvider } from "@/lib/maker/ai-providers";
import { choiceClass, ghostButton, hintClass, inputClass, linkClass, makerApi, primaryButton, Problem } from "./shared";

export type ConnectedAi = { provider: AiProvider; ending: string };

/** Choose one of the three AIs and connect it with an API key. onChange tells which connected AI is chosen. */
export default function AiConnect({ onChange }: { onChange: (provider: AiProvider | null) => void }) {
  const [connected, setConnected] = useState<ConnectedAi[] | null>(null);
  const [chosen, setChosen] = useState<AiProvider>("gemini");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    makerApi<{ connected: ConnectedAi[] }>("ai").then((d) => {
      setConnected(d.connected);
      if (d.connected[0]) setChosen(d.connected[0].provider);
    }).catch((e) => setError(e.message));
  }, []);
  const ready = connected?.find((c) => c.provider === chosen);
  useEffect(() => { onChange(ready ? chosen : null); }, [ready, chosen, onChange]);

  async function run(work: () => Promise<{ connected: ConnectedAi[] }>) {
    setBusy(true);
    setError("");
    try { setConnected((await work()).connected); setKey(""); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }
  const ai = aiProvider(chosen)!;
  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="AI chunein" className="grid grid-cols-3 gap-2">
        {AI_PROVIDERS.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={p.id === chosen} onClick={() => { setChosen(p.id); setError(""); setKey(""); }} className={`${choiceClass(p.id === chosen)} min-h-[60px] px-2 py-2.5 text-center`}>
            <span className="block font-semibold">{p.name}</span>
            <span className={`block text-xs ${connected?.some((c) => c.provider === p.id) ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-slate-600 dark:text-slate-400"}`}>{connected?.some((c) => c.provider === p.id) ? "Juda hai" : p.id === "gemini" ? "Free plan" : "Paid"}</span>
          </button>
        ))}
      </div>
      {connected && (ready ? (
        <p className={hintClass}>{ai.name} juda hai (key …{ready.ending}). Kharcha aapke {ai.name} account se hota hai. AI chatbot bhi yahi key use karta hai, hatane par wahan se bhi hat jayegi.{" "}
          <button type="button" disabled={busy} className={`${linkClass} min-h-[44px]`} onClick={() => void run(() => makerApi(`ai?provider=${chosen}`, "DELETE"))}>Hatayein</button>
        </p>
      ) : (
        <form className="space-y-3 rounded-xl border border-slate-300 p-4 dark:border-white/20" onSubmit={(e) => { e.preventDefault(); void run(() => makerApi("ai", "POST", { provider: chosen, key })); }}>
          <h3 className="font-semibold">{ai.name} jodein</h3>
          <p className={hintClass}>{ai.cost}</p>
          <ol className={`list-decimal space-y-1 pl-5 ${hintClass}`}>{ai.keySteps.map((s) => <li key={s}>{s}</li>)}</ol>
          <a href={ai.keyUrl} target="_blank" rel="noopener noreferrer" className={`${ghostButton} w-full`}>{ai.name} ki key banayein</a>
          <label className="block text-sm font-medium">API key<input className={inputClass} type="password" autoComplete="off" placeholder={ai.keyHint} value={key} onChange={(e) => setKey(e.target.value)} /></label>
          <button className={`${primaryButton} w-full`} disabled={busy || key.trim().length < 20}>{busy ? "Check ho raha hai…" : `${ai.name} jodein`}</button>
          <p className={hintClass}>Key encrypt hokar save hoti hai. Kabhi bhi hata sakte hain.</p>
        </form>
      ))}
      {error && <Problem>{error}</Problem>}
    </div>
  );
}
