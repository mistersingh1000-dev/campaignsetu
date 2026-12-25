import { consumeRateLimit } from "@/lib/rate-limit";
import { makerRoute } from "@/lib/maker/request";
import { listAiKeys, MakerError, removeAiKey, saveAiKey } from "@/lib/maker/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  return makerRoute(req, async ({ db, user }) => ({ connected: await listAiKeys(db, user.email) }));
}

export async function POST(req: Request) {
  return makerRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const limit = await consumeRateLimit(db, "ai-key", user.email, 20, 60 * 60 * 1000);
    if (!limit.allowed) throw new MakerError("Bahut baar try hua. Thodi der baad try karein.", 429);
    await saveAiKey(db, user.email, input.provider, input.key);
    return { connected: await listAiKeys(db, user.email) };
  });
}

export async function DELETE(req: Request) {
  return makerRoute(req, async ({ db, user }) => {
    await removeAiKey(db, user.email, new URL(req.url).searchParams.get("provider"));
    return { connected: await listAiKeys(db, user.email) };
  });
}
