"use client";

import { useEffect, useRef, useState } from "react";
import { ghostButton, hintClass, inputClass, primaryButton, Problem } from "@/components/ads/shared";
import { allAppSteps, appPrompt, packageName, privacyPolicy, storeListing, STORE_LIMITS } from "@/lib/maker/app-brief";
import { TEST_DAYS, TESTERS, testingClock, type AppTool } from "@/lib/maker/app-guide";
import { text, type Brief } from "@/lib/maker/brief";
import { boxClass, CopyButton } from "./shared";

const localDay = (date = new Date()) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const niceDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function CopyRow({ label, value, limit }: { label: string; value: string; limit?: number }) {
  return (
    <div className="flex items-start gap-3 border-t border-slate-200 py-3 first:border-t-0 first:pt-0 last:pb-0 dark:border-white/10">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-slate-600 dark:text-slate-400">{label}{limit ? ` (${value.length}/${limit})` : ""}</p>
        <p className="max-h-64 select-text overflow-y-auto whitespace-pre-wrap break-words font-medium">{value}</p>
      </div>
      <CopyButton value={value} label={`${label} copy karein`} />
    </div>
  );
}

function Draft({ value, label }: { value: string; label: string }) {
  const [words, setWords] = useState(value);
  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium">{label}<textarea className={inputClass} rows={9} value={words} onChange={(e) => setWords(e.target.value)} /></label>
      <CopyButton main label="Copy karein" value={words} />
    </div>
  );
}

function brandColors(brief: Brief): string[] {
  for (const step of allAppSteps) for (const field of step.fields) {
    if (field.id === "colors" && field.kind === "one") return field.options.find((o) => o.id === text(brief, "colors"))?.colors || ["#0F172A"];
  }
  return ["#0F172A"];
}

/** Draws the 512 px icon and the 1024 x 500 banner on the phone itself. The logo is not uploaded anywhere. */
function drawStoreImages(logo: HTMLImageElement, name: string, color: string): [string, string] {
  const canvas = (width: number, height: number) => {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    return [c, g] as const;
  };
  const place = (g: CanvasRenderingContext2D, x: number, y: number, box: number) => {
    const scale = box / Math.max(logo.naturalWidth, logo.naturalHeight);
    const w = logo.naturalWidth * scale, h = logo.naturalHeight * scale;
    g.drawImage(logo, x + (box - w) / 2, y + (box - h) / 2, w, h);
  };
  const [icon, i] = canvas(512, 512);
  i.fillStyle = "#ffffff";
  i.fillRect(0, 0, 512, 512);
  const square = Math.abs(logo.naturalWidth / logo.naturalHeight - 1) < 0.02;
  place(i, square ? 0 : 56, square ? 0 : 56, square ? 512 : 400);

  const [banner, b] = canvas(1024, 500);
  b.fillStyle = color;
  b.fillRect(0, 0, 1024, 500);
  b.fillStyle = "#ffffff";
  b.beginPath();
  b.roundRect(80, 130, 240, 240, 40);
  b.fill();
  place(b, 104, 154, 192);
  b.textBaseline = "middle";
  const lines = (size: number) => {
    b.font = `700 ${size}px system-ui, sans-serif`;
    const out: string[] = [];
    for (const word of name.split(" ")) {
      const longer = out.length ? `${out[out.length - 1]} ${word}` : word;
      if (out.length && b.measureText(longer).width <= 580) out[out.length - 1] = longer;
      else out.push(word);
    }
    return out;
  };
  let size = 84;
  while (size > 34 && (lines(size).length > 2 || lines(size).some((l) => b.measureText(l).width > 580))) size -= 4;
  const rows = lines(size);
  rows.forEach((row, n) => b.fillText(row, 370, 250 + (n - (rows.length - 1) / 2) * size * 1.15));
  return [icon.toDataURL("image/png"), banner.toDataURL("image/jpeg", 0.92)];
}

function StoreImages({ brief }: { brief: Brief }) {
  const [made, setMade] = useState<[string, string] | null>(null);
  const [error, setError] = useState("");
  function choose(file: File | undefined) {
    if (!file) return;
    setError("");
    const url = URL.createObjectURL(file);
    const logo = new Image();
    logo.onload = () => {
      URL.revokeObjectURL(url);
      if (logo.naturalWidth && logo.naturalHeight) setMade(drawStoreImages(logo, text(brief, "name").trim(), brandColors(brief)[0]));
      else setError("Is file ka size nahi mila. PNG ya JPG logo chunein.");
    };
    logo.onerror = () => {
      URL.revokeObjectURL(url);
      setError("Ye file photo nahi hai. PNG ya JPG logo chunein.");
    };
    logo.src = url;
  }
  return (
    <div className="space-y-4">
      <label className={`${made ? ghostButton : primaryButton} w-full cursor-pointer focus-within:ring-2 focus-within:ring-emerald-500`}>
        {made ? "Dusra logo chunein" : "Logo chunein"}
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {error && <Problem>{error}</Problem>}
      {made && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <img src={made[0]} alt="App icon" width={96} height={96} className="rounded-2xl border border-slate-200 dark:border-white/10" />
            <a className={`${ghostButton} flex-1`} href={made[0]} download="play-store-icon-512.png">Icon download karein</a>
          </div>
          <img src={made[1]} alt="Play Store banner" width={1024} height={500} className="h-auto w-full rounded-xl border border-slate-200 dark:border-white/10" />
          <a className={`${ghostButton} w-full`} href={made[1]} download="play-store-banner-1024x500.jpg">Banner download karein</a>
        </div>
      )}
    </div>
  );
}

function Testers({ brief, testStart, onTestStart }: { brief: Brief; testStart: string; onTestStart: (day: string) => void }) {
  const [link, setLink] = useState("");
  const [today, setToday] = useState("");
  useEffect(() => setToday(localDay()), []);
  const clock = testStart && today ? testingClock(testStart, today) : null;
  const message = [
    `Namaste! Meri nayi app "${text(brief, "name").trim()}" ki testing me madad chahiye.`,
    `1. Is link ko apne phone me kholein: ${link.trim() || "[testing link]"}`,
    "2. Become a tester dabayein aur app install karein.",
    `3. ${TEST_DAYS} din tak app na hatayein aur testing se bahar na niklein. Har do-teen din me ek baar khol lein.`,
    "4. Jo achha ya kharab lage, mujhe bata dein. Shukriya!",
  ].join("\n");
  return (
    <div className="space-y-4">
      <div className={`${boxClass} space-y-3`}>
        <h3 className="font-semibold">Testers ko message bhejein</h3>
        <label className="block text-sm font-medium">Play Console wala testing link<input className={inputClass} type="url" inputMode="url" placeholder="https://play.google.com/apps/testing/…" value={link} onChange={(e) => setLink(e.target.value)} /></label>
        <p className="whitespace-pre-wrap break-words rounded-xl bg-slate-100 p-3 text-sm dark:bg-white/5">{message}</p>
        {/^https:\/\/\S+$/.test(link.trim())
          ? <a className={`${primaryButton} w-full`} href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">WhatsApp par bhejein</a>
          : <p className={hintClass}>Link daalte hi WhatsApp ka button aa jayega.</p>}
      </div>
      <div className={`${boxClass} space-y-3`}>
        <h3 className="font-semibold">{TEST_DAYS} din ki ginti</h3>
        <label className="block text-sm font-medium">{TESTERS}va tester kis din juda?<input className={inputClass} type="date" max={today || undefined} value={testStart} onChange={(e) => onTestStart(e.target.value)} /></label>
        {clock && (
          <div role="status">
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${(clock.passed / TEST_DAYS) * 100}%` }} /></div>
            <p className="mt-2 font-semibold">{clock.ready ? `${TEST_DAYS} din pure. Ab Play Console me apply kar sakte hain.` : `${clock.passed} din ho gaye. ${niceDay(clock.applyOn)} ko apply kar sakte hain.`}</p>
            <p className={hintClass}>Ye andaza tabhi sahi hai jab {TESTERS} log lagataar jude rahein. Pakki ginti Play Console me dikhti hai.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AppTools({ tool, brief, testStart, onTestStart }: { tool: AppTool; brief: Brief; testStart: string; onTestStart: (day: string) => void }) {
  const today = useRef(niceDay(localDay()));
  if (tool === "prompt") return <Draft label="Aapka prompt" value={appPrompt(brief)} />;
  if (tool === "privacy") return <Draft label="Privacy policy ka draft" value={privacyPolicy(brief, today.current)} />;
  if (tool === "package") return <div className={boxClass}><CopyRow label="Package name" value={packageName(brief)} /></div>;
  if (tool === "images") return <StoreImages brief={brief} />;
  if (tool === "testers") return <Testers brief={brief} testStart={testStart} onTestStart={onTestStart} />;
  const listing = storeListing(brief);
  return (
    <div className={boxClass}>
      <CopyRow label="App name" value={listing.name} limit={STORE_LIMITS.name} />
      <CopyRow label="Short description" value={listing.short} limit={STORE_LIMITS.short} />
      <CopyRow label="Full description" value={listing.full} limit={STORE_LIMITS.full} />
    </div>
  );
}
