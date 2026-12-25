import { makerRoute } from "@/lib/maker/request";
import { createApp, listApps } from "@/lib/maker/app-store";
import { MakerError } from "@/lib/maker/store";
import { consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(req: Request) {
  return makerRoute(req, async ({ db, user }) => ({ apps: await listApps(db, user.email) }));
}

export async function POST(req: Request) {
  return makerRoute(req, async ({ db, user }) => {
    const limit = await consumeRateLimit(db, "app-create", user.email, 30, 60 * 60 * 1000);
    if (!limit.allowed) throw new MakerError("Bahut saari app ek saath ban gayi. Thodi der baad try karein.", 429);
    return { app: await createApp(db, user.email) };
  });
}
