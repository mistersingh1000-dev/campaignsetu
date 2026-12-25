import { makerRoute } from "@/lib/maker/request";
import { deleteProject, getProject, readCode, updateProject } from "@/lib/maker/store";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  const { id } = await params;
  return makerRoute(req, async ({ db, user }) => ({ project: await getProject(db, user.email, id), code: await readCode(db, user.email, id) }));
}

export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  return makerRoute(req, async ({ db, user }) => ({ project: await updateProject(db, user.email, id, await req.json().catch(() => ({}))) }));
}

export async function DELETE(req: Request, { params }: Params) {
  const { id } = await params;
  return makerRoute(req, ({ db, user }) => deleteProject(db, user.email, id));
}
