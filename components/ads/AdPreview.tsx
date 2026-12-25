import type { AdDraftInput } from "@/lib/ad-maker";

const BUTTON = { whatsapp: "WhatsApp", leads: "Sign up", engagement: "", "": "" };

/** A rough Facebook feed preview. Meta decides the exact look for each placement. */
export default function AdPreview({ input, image, pageName }: { input: AdDraftInput; image: string; pageName: string }) {
  return (
    <figure className="on-light mx-auto w-full max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900">
      <div className="flex items-center gap-2.5 p-3">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-200 text-sm font-bold">{(pageName || "P").slice(0, 1).toUpperCase()}</span>
        <span><span className="block text-sm font-semibold">{pageName || "Aapka Page"}</span><span className="block text-xs text-slate-500">Sponsored</span></span>
      </div>
      <p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words px-3 pb-3 text-sm">{input.text || "Aapka text yahan dikhega"}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image ? <img src={image} alt="Ad ki photo" className="block w-full" /> : <div className="grid aspect-square place-items-center bg-slate-100 text-sm text-slate-500">Photo yahan dikhegi</div>}
      {input.goal !== "engagement" && (
        <div className="flex items-center justify-between gap-3 bg-slate-100 p-3">
          <span className="min-w-0 break-words text-sm font-semibold">{input.headline || "Headline"}</span>
          {BUTTON[input.goal] && <span className="shrink-0 rounded-md bg-slate-300 px-3 py-1.5 text-sm font-semibold">{BUTTON[input.goal]}</span>}
        </div>
      )}
      <figcaption className="sr-only">Ad ka andaazan preview</figcaption>
    </figure>
  );
}
