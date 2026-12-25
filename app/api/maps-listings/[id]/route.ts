import { adsRoute } from "@/lib/ads-request";
import { deleteListing, getListing, updateListing } from "@/lib/listing-store";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  const { id } = await params;
  return adsRoute(req, async ({ db, user }) => ({ listing: await getListing(db, user.email, id) }));
}

export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  return adsRoute(req, async ({ db, user }) => ({ listing: await updateListing(db, user.email, id, await req.json().catch(() => ({}))) }));
}

export async function DELETE(req: Request, { params }: Params) {
  const { id } = await params;
  return adsRoute(req, ({ db, user }) => deleteListing(db, user.email, id));
}
