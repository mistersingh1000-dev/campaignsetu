import { makerRoute } from "@/lib/maker/request";
import { deleteApp, getApp, updateApp } from "@/lib/maker/app-store";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  const { id } = await params;
  return makerRoute(req, async ({ db, user }) => ({ app: await getApp(db, user.email, id) }));
}

export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  return makerRoute(req, async ({ db, user }) => ({ app: await updateApp(db, user.email, id, await req.json().catch(() => ({}))) }));
}

export async function DELETE(req: Request, { params }: Params) {
  const { id } = await params;
  return makerRoute(req, ({ db, user }) => deleteApp(db, user.email, id));
}
