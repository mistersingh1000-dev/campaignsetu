import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { socialRoute } from "@/lib/social-request";
import { reserveUpload, SocialRequestError, storageReady } from "@/lib/social-uploads";

export const runtime = "nodejs";

/** Gives the browser permission to upload one file straight to storage. */
export async function POST(req: Request) {
  return socialRoute(req, async ({ db, user }) => {
    if (!storageReady()) throw new SocialRequestError("Video storage abhi set nahi hui hai. Support se baat karein.", 503);
    const input = await req.json().catch(() => ({}));
    const pathname = String(input.pathname || "");
    const limits = await reserveUpload(db, user.email, pathname, Number(input.size), Number(input.copies));
    return { token: await generateClientTokenFromReadWriteToken({ pathname, ...limits, addRandomSuffix: false, allowOverwrite: false, validUntil: Date.now() + 3 * 3_600_000 }) };
  });
}
