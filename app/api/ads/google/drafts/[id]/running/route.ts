import { adsRoute } from "@/lib/ads-request";
import { AdStoreError } from "@/lib/ad-store";
import { setGoogleAdRunning } from "@/lib/google-ad-store";

export const runtime = "nodejs";

/** Starts (spends money) or pauses a built ad. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return adsRoute(req, async ({ db, user }) => {
    const { run } = await req.json().catch(() => ({}));
    if (typeof run !== "boolean") throw new AdStoreError("Start ya pause batayein.");
    return { ad: await setGoogleAdRunning(db, user.email, id, run) };
  });
}
