import { after } from "next/server";
import { blob, socialRoute } from "@/lib/social-request";
import { createPost, listPosts, runDuePosts, type SocialPost } from "@/lib/social-queue";

export const runtime = "nodejs";
export const maxDuration = 300;

const view = ({ userId: _user, lockedUntilMs: _lock, srt, targets, ...post }: SocialPost) => ({
  ...post,
  hasSrt: Boolean(srt),
  targets: Object.entries(targets).map(([key, { step, ...t }]) => ({ key, ...t, canRetry: t.state === "failed" && (t.platform !== "youtube" || Boolean(step.videoId)) })),
});

export async function GET(req: Request) {
  return socialRoute(req, async ({ db, user }) => {
    const posts = await listPosts(db, user.email);
    // An open page also sends posts that are due, without waiting for the next scheduled run.
    if (posts.some((p) => p.dueAtMs !== null && p.dueAtMs <= Date.now() && p.lockedUntilMs <= Date.now())) after(() => runDuePosts(db, { blob }));
    return { posts: posts.map(view) };
  });
}

export async function POST(req: Request) {
  return socialRoute(req, async ({ db, user, origin }) => {
    const { post, youtubeUpload } = await createPost(db, user.email, await req.json().catch(() => ({})), origin, { blob });
    if (!post.publishAtMs) after(() => runDuePosts(db, { blob }));
    return { post: view(post), youtubeUpload };
  });
}
