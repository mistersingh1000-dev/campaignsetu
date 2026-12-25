import { consumeRateLimit } from "@/lib/rate-limit";
import { makerRoute } from "@/lib/maker/request";
import { addFile, MakerError } from "@/lib/maker/store";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return makerRoute(req, async ({ db, user }) => {
    const limit = await consumeRateLimit(db, "maker-file", user.email, 120, 60 * 60 * 1000);
    if (!limit.allowed) throw new MakerError("Bahut saari files ek saath lag gayi. Thodi der baad try karein.", 429);
    return { project: await addFile(db, user.email, id, await req.json().catch(() => ({}))) };
  });
}
