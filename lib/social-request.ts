import { NextResponse } from "next/server";
import { del, head } from "@vercel/blob";
import type { Firestore } from "firebase-admin/firestore";
import type { AppUser } from "./db";
import { crmRequestContext } from "./crm-request-context";
import { SocialRequestError, type BlobApi } from "./social-uploads";

export const blob: BlobApi = { head: (path) => head(path), del: (path) => del(path) };

export function socialAllowed(user: AppUser): boolean {
  const admins = [process.env.ADMIN_EMAIL || "", ...(process.env.ADMIN_EMAILS || "").split(",")].map((s) => s.trim().toLowerCase()).filter(Boolean);
  return admins.includes(user.email.toLowerCase()) || (user as { social_publisher_enabled?: boolean }).social_publisher_enabled === true;
}

type Work = (ctx: { db: Firestore; user: AppUser; origin: string }) => Promise<unknown>;

/** Signs in the caller, checks access, blocks cross-site writes and turns known errors into messages. */
export async function socialRoute(req: Request, work: Work, needsAccess = true) {
  const context = await crmRequestContext();
  if (context.error) return context.error;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const origin = site ? new URL(site).origin : "";
  if (req.method !== "GET" && (!origin || req.headers.get("origin") !== origin)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (needsAccess && !socialAllowed(context.user!)) return NextResponse.json({ error: "Social media plan aapke account par chalu nahi hai. Support se baat karein." }, { status: 403 });
  try {
    return NextResponse.json((await work({ db: context.db!, user: context.user!, origin })) ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    if (error instanceof SocialRequestError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Social request failed", error?.message || error);
    return NextResponse.json({ error: "Abhi ye kaam nahi hua. Thodi der baad try karein." }, { status: 503 });
  }
}
