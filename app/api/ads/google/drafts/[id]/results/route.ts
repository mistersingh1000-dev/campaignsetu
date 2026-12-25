import { adsRoute } from "@/lib/ads-request";
import { googleAdResults } from "@/lib/google-ad-store";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return adsRoute(req, async ({ db, user }) => ({ results: await googleAdResults(db, user.email, id) }));
}
