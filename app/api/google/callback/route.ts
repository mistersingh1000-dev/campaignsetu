import { NextRequest, NextResponse } from "next/server";
import { crmRequestContext } from "@/lib/crm-request-context";
import { completeGoogleAuth, GOOGLE_STATE_COOKIE } from "@/lib/google-oauth";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const site = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
  const c = await crmRequestContext();
  if (c.error) return NextResponse.redirect(new URL("/login", site));
  const outcome = await completeGoogleAuth(c.db!, c.user!.email, {
    code: req.nextUrl.searchParams.get("code") || "",
    state: req.nextUrl.searchParams.get("state") || "",
    cookie: req.cookies.get(GOOGLE_STATE_COOKIE)?.value || "",
  }).catch((error) => {
    console.error("Google sign-in failed", error?.message || error);
    return { next: "/dashboard", result: "error" as const };
  });
  const res = NextResponse.redirect(new URL(`${outcome.next}?google=${outcome.result}`, site));
  res.cookies.delete(GOOGLE_STATE_COOKIE);
  return res;
}
