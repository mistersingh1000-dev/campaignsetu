import { adsRoute } from "@/lib/ads-request";
import { AdStoreError, setAdRunning } from "@/lib/ad-store";

export const runtime = "nodejs";

/** Starts (spends money) or pauses a built ad. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return adsRoute(req, async ({ db, user }) => {
    const { run } = await req.json().catch(() => ({}));
    if (typeof run !== "boolean") throw new AdStoreError("Start ya pause batayein.");
    return { ad: await setAdRunning(db, user.email, id, run) };
  });
}
