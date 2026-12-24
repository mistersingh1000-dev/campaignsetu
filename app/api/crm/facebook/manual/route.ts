import { NextResponse } from "next/server";
import { crmRequestContext } from "@/lib/crm-request-context";
import { connectFacebookPageManually } from "@/lib/facebook-lead-onboarding";
import { CrmPlanError } from "@/lib/crm-plans";
import { isAccessToken, isAppSecret, isNumericId } from "@/lib/manual-connect";
export const runtime = "nodejs";

/** Connect a Facebook Page (lead forms, Messenger, Instagram DMs) with the customer's own Meta app. */
export async function POST(req: Request) {
  const c = await crmRequestContext();
  if (c.error) return c.error;
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  if (!origin || req.headers.get("origin") !== new URL(origin).origin) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const input = await req.json().catch(() => ({}));
  const pageId = String(input.pageId || "").trim();
  const pageToken = String(input.pageToken || "").trim();
  const appSecret = String(input.appSecret || "").trim();
  if (!isNumericId(pageId)) return NextResponse.json({ error: "Page ID sahi nahi hai (sirf numbers)." }, { status: 400 });
  if (!isAccessToken(pageToken)) return NextResponse.json({ error: "Page access token poora paste karein." }, { status: 400 });
  if (!isAppSecret(appSecret)) return NextResponse.json({ error: "App Secret 32 characters ka hota hai." }, { status: 400 });
  try {
    const page = await connectFacebookPageManually(c.db!, c.user!.email, { pageId, pageToken, appSecret });
    return NextResponse.json({ page });
  } catch (e: any) {
    if (e instanceof CrmPlanError) return NextResponse.json({ error: e.message, code: e.code }, { status: 402 });
    const msg = e?.message;
    if (msg === "page_token_invalid") return NextResponse.json({ error: "Meta ne Page token reject kiya. Token isi Page ka hona chahiye." }, { status: 400 });
    if (msg === "page_workspace_conflict") return NextResponse.json({ error: "Ye Page kisi aur account se connected hai." }, { status: 409 });
    return NextResponse.json({ error: "Meta par Page subscribe nahi ho paya. Token me leads_retrieval, pages_manage_metadata, pages_messaging permissions check karein." }, { status: 502 });
  }
}
