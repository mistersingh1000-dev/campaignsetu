import { cleanPhone, cleanWebsite, type GoogleAdInput, type GoogleChannel } from "@/lib/google-ad-maker";

export const CTA_LABEL: Record<string, string> = {
  LEARN_MORE: "Learn more", CONTACT_US: "Contact us", GET_QUOTE: "Get quote", BOOK_NOW: "Book now", SHOP_NOW: "Shop now", ORDER_NOW: "Order now", SIGN_UP: "Sign up", VISIT_SITE: "Visit site",
};

/** A rough look of the ad. Google picks the final mix of lines for each person. */
export default function GooglePreview({ channel, input, logo }: { channel: GoogleChannel; input: GoogleAdInput; logo: string }) {
  const website = cleanWebsite(input.website);
  const host = website ? new URL(website).hostname.replace(/^www\./, "") : "aapkiwebsite.com";
  const phone = cleanPhone(input.phone);
  if (channel === "search") {
    return (
      <figure className="on-light mx-auto w-full max-w-sm rounded-xl border border-slate-200 bg-white p-4 text-slate-900">
        <p className="text-xs font-bold">Sponsored</p>
        <p className="mt-2 truncate text-sm text-slate-700">{host}</p>
        <p className="mt-1 break-words text-lg leading-snug text-[#1a0dab]">{input.headlines.slice(0, 3).join(" | ") || "Aapki headline yahan dikhegi"}</p>
        <p className="mt-1 break-words text-sm leading-relaxed text-slate-700">{input.descriptions.slice(0, 2).join(" ") || "Description yahan dikhega"}</p>
        {phone && <p className="mt-3 border-t border-slate-200 pt-3 text-sm font-semibold text-[#1a0dab]">Call {phone}</p>}
        <figcaption className="sr-only">Google Search ad ka andaazan preview</figcaption>
      </figure>
    );
  }
  return (
    <figure className="on-light mx-auto w-full max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {input.videoId ? <img src={`https://i.ytimg.com/vi/${input.videoId}/hqdefault.jpg`} alt={input.videoTitle || "Video"} className="block aspect-video w-full bg-slate-900 object-cover" /> : <div className="grid aspect-video place-items-center bg-slate-100 text-sm text-slate-500">Video yahan dikhegi</div>}
      <div className="flex gap-3 p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo ? <img src={logo} alt="Logo" className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <span className="h-10 w-10 shrink-0 rounded-full bg-slate-200" />}
        <div className="min-w-0">
          <p className="break-words font-semibold leading-snug">{input.headlines[0] || "Aapki headline"}</p>
          <p className="mt-0.5 break-words text-sm text-slate-600">{input.descriptions[0] || "Description yahan dikhega"}</p>
          <p className="mt-1 text-xs text-slate-600"><b>Sponsored</b> · {input.businessName || "Business ka naam"}</p>
        </div>
      </div>
      <p className="mx-3 mb-3 rounded-full bg-[#065fd4] py-2 text-center text-sm font-semibold text-white">{CTA_LABEL[input.cta] || "Button"}</p>
      <figcaption className="sr-only">YouTube ad ka andaazan preview</figcaption>
    </figure>
  );
}
