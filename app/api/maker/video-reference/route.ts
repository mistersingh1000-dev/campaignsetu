import { consumeRateLimit } from "@/lib/rate-limit";
import { makerRoute } from "@/lib/maker/request";
import { MakerError } from "@/lib/maker/store";
import { studyReference } from "@/lib/maker/video-reference";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  return makerRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const limit = await consumeRateLimit(db, "video-reference", user.email, 30, 60 * 60 * 1000);
    if (!limit.allowed) throw new MakerError("Ek ghante me bahut video dekh li. Thodi der baad try karein.", 429);
    return studyReference(db, user.email, input, AbortSignal.timeout(105_000));
  });
}
