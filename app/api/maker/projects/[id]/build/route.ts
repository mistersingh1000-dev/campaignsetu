import { after } from "next/server";
import { consumeRateLimit } from "@/lib/rate-limit";
import { makerProblem, makerRoute } from "@/lib/maker/request";
import { MakerError, readCode, startBuild } from "@/lib/maker/store";

export const runtime = "nodejs";
export const maxDuration = 300;

// Leaves time to save the result before the server stops the request.
const AI_TIME_MS = 280_000;

/** Streams one JSON object per line: { text } while the AI writes, then { project, code } or { error }. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return makerRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const limit = await consumeRateLimit(db, "maker-build", user.email, 30, 60 * 60 * 1000);
    if (!limit.allowed) throw new MakerError("Ek ghante me bahut baar ban chuka hai. Thodi der baad try karein.", 429);
    const build = await startBuild(db, user.email, id, { provider: input.provider, change: input.change });
    const encoder = new TextEncoder();
    let open = true;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (data: unknown) => {
          if (open) controller.enqueue(encoder.encode(JSON.stringify(data) + "\n"));
        };
        const work = build(AbortSignal.timeout(AI_TIME_MS), (text) => send({ text }))
          .then(async (project) => send({ project, code: await readCode(db, user.email, id) }))
          .catch((error) => send({ error: makerProblem(error).message }))
          .finally(() => { if (open) controller.close(); });
        // The website is still saved when the customer closes the page.
        after(work);
      },
      cancel() { open = false; },
    });
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
  });
}
