import { adsRoute } from "@/lib/ads-request";
import { AdStoreError } from "@/lib/ad-store";
import { youtubeId } from "@/lib/google-ad-maker";

export const runtime = "nodejs";

/** Checks that a YouTube link opens for everyone, which an ad needs, and returns its title. */
export async function GET(req: Request) {
  return adsRoute(req, async () => {
    const id = youtubeId(new URL(req.url).searchParams.get("url"));
    if (!id) throw new AdStoreError("Ye YouTube video ka link nahi hai. YouTube me Share → Copy link se link lein.");
    const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { cache: "no-store" });
    if (!response.ok) throw new AdStoreError("Ye video nahi khuli. YouTube Studio me video ko Public ya Unlisted karein.");
    const data = await response.json().catch(() => ({}));
    return { id, title: String(data.title || "").slice(0, 200) };
  });
}
