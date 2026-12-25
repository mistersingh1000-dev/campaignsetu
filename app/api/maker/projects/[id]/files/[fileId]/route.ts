import { makerRoute } from "@/lib/maker/request";
import { changeFile, readFile } from "@/lib/maker/store";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string; fileId: string }> };

export async function GET(req: Request, { params }: Params) {
  const { id, fileId } = await params;
  return makerRoute(req, async ({ db, user }) => {
    const file = await readFile(db, user.email, id, fileId);
    return new Response(Buffer.from(file.data, "base64"), { headers: { "Content-Type": file.mime, "Cache-Control": "private, max-age=86400, immutable" } });
  });
}

export async function PUT(req: Request, { params }: Params) {
  const { id, fileId } = await params;
  return makerRoute(req, async ({ db, user }) => ({ project: await changeFile(db, user.email, id, fileId, String((await req.json().catch(() => ({}))).note || "")) }));
}

export async function DELETE(req: Request, { params }: Params) {
  const { id, fileId } = await params;
  return makerRoute(req, async ({ db, user }) => ({ project: await changeFile(db, user.email, id, fileId, null) }));
}
