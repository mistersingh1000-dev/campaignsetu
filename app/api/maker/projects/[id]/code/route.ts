import { makerRoute } from "@/lib/maker/request";
import { importCode, readCode, undoCode } from "@/lib/maker/store";

export const runtime = "nodejs";

/** { answer } saves code pasted from a chat. { undo: true } brings the previous version back. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return makerRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const project = input.undo === true ? await undoCode(db, user.email, id) : await importCode(db, user.email, id, input.answer);
    return { project, code: await readCode(db, user.email, id) };
  });
}
