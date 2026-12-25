import { adsRoute } from "@/lib/ads-request";
import { deleteAd, getAd, getAdImage, updateAd } from "@/lib/ad-store";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  const { id } = await params;
  return adsRoute(req, async ({ db, user }) => ({ ad: await getAd(db, user.email, id), image: await getAdImage(db, user.email, id) }));
}

export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  return adsRoute(req, async ({ db, user }) => ({ ad: await updateAd(db, user.email, id, await req.json().catch(() => ({}))) }));
}

export async function DELETE(req: Request, { params }: Params) {
  const { id } = await params;
  return adsRoute(req, ({ db, user }) => deleteAd(db, user.email, id));
}
