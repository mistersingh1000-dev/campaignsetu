import { consumeRateLimit } from "@/lib/rate-limit";
import { makerRoute } from "@/lib/maker/request";
import { createProject, listProjects, MakerError } from "@/lib/maker/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  return makerRoute(req, async ({ db, user }) => ({ projects: await listProjects(db, user.email, new URL(req.url).searchParams.get("kind")) }));
}

export async function POST(req: Request) {
  return makerRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const limit = await consumeRateLimit(db, "maker-create", user.email, 30, 60 * 60 * 1000);
    if (!limit.allowed) throw new MakerError("Bahut saare project ek saath ban gaye. Thodi der baad try karein.", 429);
    return { project: await createProject(db, user.email, input.kind) };
  });
}
