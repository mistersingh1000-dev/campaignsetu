import { consumeRateLimit } from "@/lib/rate-limit";
import { polishPrompt } from "@/lib/maker/prompt-store";
import { makerRoute } from "@/lib/maker/request";
import { MakerError } from "@/lib/maker/store";

export const runtime = "nodejs";
export const maxDuration = 120;

// Leaves time to save the result before the server stops the request.
const AI_TIME_MS = 105_000;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return makerRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const limit = await consumeRateLimit(db, "prompt-polish", user.email, 60, 60 * 60 * 1000);
    if (!limit.allowed) throw new MakerError("Ek ghante me bahut baar ban chuka hai. Thodi der baad try karein.", 429);
    return { prompt: await polishPrompt(db, user.email, id, input, AbortSignal.timeout(AI_TIME_MS)) };
  });
}
