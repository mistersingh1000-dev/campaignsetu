import { NextRequest, NextResponse } from "next/server";
import { crmRequestContext } from "@/lib/crm-request-context";
import { beginGoogleAuth, googleConfigured, GOOGLE_STATE_COOKIE, isGoogleProduct, safeNext } from "@/lib/google-oauth";

export const runtime = "nodejs";

/** Sends the signed-in customer to Google. ?product=ads|business|youtube&next=/dashboard/... */
export async function GET(req: NextRequest) {
  const site = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
  const c = await crmRequestContext();
  if (c.error) return NextResponse.redirect(new URL("/login", site));
  const product = req.nextUrl.searchParams.get("product");
  if (!isGoogleProduct(product)) return NextResponse.json({ error: "Unknown Google product." }, { status: 400 });
  const next = safeNext(req.nextUrl.searchParams.get("next"), product);
  if (!googleConfigured()) return NextResponse.redirect(new URL(`${next}?google=not_configured`, site));
  const { state, url } = await beginGoogleAuth(c.db!, c.user!.email, product, next);
  const res = NextResponse.redirect(url);
  res.cookies.set(GOOGLE_STATE_COOKIE, state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 900 });
  return res;
}
