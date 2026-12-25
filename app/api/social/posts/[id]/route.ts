import { after } from "next/server";
import { blob, socialRoute } from "@/lib/social-request";
import { deletePost, reportYoutube, reschedulePost, retryPost, runDuePosts } from "@/lib/social-queue";
import { SocialRequestError } from "@/lib/social-uploads";

export const runtime = "nodejs";
export const maxDuration = 300;
type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  return socialRoute(req, async ({ db, user }) => {
    const { id } = await params;
    const input = await req.json().catch(() => ({}));
    if (input.action === "youtube") await reportYoutube(db, user.email, id, input.videoId);
    else if (input.action === "retry") await retryPost(db, user.email, id);
    else if (input.action === "time") await reschedulePost(db, user.email, id, input.publishAtMs == null ? null : Number(input.publishAtMs));
    else throw new SocialRequestError("Invalid request.");
    after(() => runDuePosts(db, { blob }));
  });
}

export async function DELETE(req: Request, { params }: Params) {
  return socialRoute(req, async ({ db, user }) => deletePost(db, user.email, (await params).id));
}
