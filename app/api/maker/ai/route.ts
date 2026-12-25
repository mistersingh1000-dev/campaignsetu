import { consumeRateLimit } from "@/lib/rate-limit";
import { makerRoute } from "@/lib/maker/request";
import { listAiKeys, removeAiKey } from "@/lib/ai-keys";
import { aiProvider } from "@/lib/maker/ai-providers";
import { connectAi, MakerError } from "@/lib/maker/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  return makerRoute(req, async ({ db, user }) => ({ connected: await listAiKeys(db, user.email) }));
}

export async function POST(req: Request) {
  return makerRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const limit = await consumeRateLimit(db, "ai-key", user.email, 20, 60 * 60 * 1000);
    if (!limit.allowed) throw new MakerError("Bahut baar try hua. Thodi der baad try karein.", 429);
    await connectAi(db, user.email, input.provider, input.key);
    return { connected: await listAiKeys(db, user.email) };
  });
}

export async function DELETE(req: Request) {
  return makerRoute(req, async ({ db, user }) => {
    const ai = aiProvider(new URL(req.url).searchParams.get("provider"));
    if (!ai) throw new MakerError("AI chunein.");
    await removeAiKey(db, user.email, ai.id);
    return { connected: await listAiKeys(db, user.email) };
  });
}
