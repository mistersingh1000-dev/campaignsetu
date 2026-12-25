import { adsRoute } from "@/lib/ads-request";
import { deleteGoogleAd, getGoogleAd, getGoogleLogo, updateGoogleAd } from "@/lib/google-ad-store";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  const { id } = await params;
  return adsRoute(req, async ({ db, user }) => ({ ad: await getGoogleAd(db, user.email, id), logo: await getGoogleLogo(db, user.email, id) }));
}

export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  return adsRoute(req, async ({ db, user }) => ({ ad: await updateGoogleAd(db, user.email, id, await req.json().catch(() => ({}))) }));
}

export async function DELETE(req: Request, { params }: Params) {
  const { id } = await params;
  return adsRoute(req, ({ db, user }) => deleteGoogleAd(db, user.email, id));
}
