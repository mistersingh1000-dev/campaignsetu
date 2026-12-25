import { consumeRateLimit } from "@/lib/rate-limit";
import { createPrompt, listPrompts } from "@/lib/maker/prompt-store";
import { makerRoute } from "@/lib/maker/request";
import { MakerError } from "@/lib/maker/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  return makerRoute(req, async ({ db, user }) => ({ prompts: await listPrompts(db, user.email) }));
}

export async function POST(req: Request) {
  return makerRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const limit = await consumeRateLimit(db, "prompt-create", user.email, 60, 60 * 60 * 1000);
    if (!limit.allowed) throw new MakerError("Ek ghante me bahut prompt ban gaye. Thodi der baad try karein.", 429);
    return { prompt: await createPrompt(db, user.email, input.brief) };
  });
}
