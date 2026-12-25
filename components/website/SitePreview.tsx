"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CodeFile } from "@/lib/maker/code";
import { previewPage } from "@/lib/website/website";
import { choiceClass, ghostButton } from "@/components/maker/shared";

const WIDTH = { phone: 390, computer: 1280 };

/** The website in a locked frame: its code can't reach this dashboard or the customer's login. */
export default function SitePreview({ files, pictures }: { files: CodeFile[]; pictures: Record<string, string> }) {
  const [page, setPage] = useState("index.html");
  const [device, setDevice] = useState<keyof typeof WIDTH>("phone");
  const [full, setFull] = useState(false);
  const [space, setSpace] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const pages = files.filter((f) => f.path.endsWith(".html")).map((f) => f.path);
  const current = pages.includes(page) ? page : "index.html";
  const html = useMemo(() => previewPage(files, pictures, current), [files, pictures, current]);

  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setSpace(entry.contentRect.width));
    if (box.current) watch.observe(box.current);
    return () => watch.disconnect();
  }, [full]);
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && typeof e.data?.makerPage === "string") setPage(e.data.makerPage);
    };
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    window.addEventListener("message", listen);
    window.addEventListener("keydown", close);
    return () => { window.removeEventListener("message", listen); window.removeEventListener("keydown", close); };
  }, []);

  const width = full ? Math.max(space, device === "computer" ? WIDTH.computer : 0) : WIDTH[device];
  const scale = space ? Math.min(1, space / width) : 1;
  const bar = (
    <div className="flex flex-wrap items-center gap-2">
      {(["phone", "computer"] as const).map((d) => <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)} className={`${choiceClass(device === d)} min-h-[44px] px-4 text-sm font-semibold`}>{d === "phone" ? "Phone" : "Computer"}</button>)}
      {pages.length > 1 && <select aria-label="Page" className="min-h-[44px] min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base dark:border-white/20 dark:bg-[#0d1424]" value={current} onChange={(e) => setPage(e.target.value)}>{pages.map((p) => <option key={p}>{p}</option>)}</select>}
      <button type="button" className={`${ghostButton} !min-h-[44px] ml-auto !text-sm`} onClick={() => setFull(!full)}>{full ? "Band karein" : "Badi karein"}</button>
    </div>
  );
  return (
    <div className={full ? "fixed inset-0 z-[80] flex flex-col gap-2 bg-white p-2 dark:bg-[#0d1424]" : "space-y-3"}>
      {bar}
      <div ref={box} className={`overflow-hidden rounded-xl border border-slate-300 bg-white dark:border-white/20 ${full ? "min-h-0 flex-1" : ""}`} style={full ? undefined : { height: 620 }}>
        <iframe
          ref={frame} title="Website preview" srcDoc={html} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms" referrerPolicy="no-referrer"
          className="mx-auto block origin-top-left border-0"
          style={{ width, height: `${100 / scale}%`, transform: scale < 1 ? `scale(${scale})` : undefined }}
        />
      </div>
    </div>
  );
}
