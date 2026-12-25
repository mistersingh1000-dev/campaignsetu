import { deletePrompt, getPrompt, updatePrompt } from "@/lib/maker/prompt-store";
import { makerRoute } from "@/lib/maker/request";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  const { id } = await params;
  return makerRoute(req, async ({ db, user }) => ({ prompt: await getPrompt(db, user.email, id) }));
}

export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  return makerRoute(req, async ({ db, user }) => ({ prompt: await updatePrompt(db, user.email, id, await req.json().catch(() => ({}))) }));
}

export async function DELETE(req: Request, { params }: Params) {
  const { id } = await params;
  return makerRoute(req, ({ db, user }) => deletePrompt(db, user.email, id));
}
