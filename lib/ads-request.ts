import { NextResponse } from "next/server";
import type { Firestore } from "firebase-admin/firestore";
import type { AppUser } from "./db";
import { crmRequestContext } from "./crm-request-context";
import { AdStoreError } from "./ad-store";
import { MetaAdError } from "./meta-ads";

type Work = (ctx: { db: Firestore; user: AppUser }) => Promise<unknown>;

/** Signs in the caller, blocks cross-site writes and turns known errors into messages. */
export async function adsRoute(req: Request, work: Work) {
  const context = await crmRequestContext();
  if (context.error) return context.error;
  if (req.method !== "GET") {
    const site = process.env.NEXT_PUBLIC_SITE_URL;
    if (!site || req.headers.get("origin") !== new URL(site).origin) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  try {
    const data = await work({ db: context.db!, user: context.user! });
    return NextResponse.json(data ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    if (error instanceof AdStoreError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof MetaAdError) return NextResponse.json({ error: error.message }, { status: 502 });
    console.error("Ad Maker request failed", error?.message || error);
    return NextResponse.json({ error: "Abhi ye kaam nahi hua. Thodi der baad try karein." }, { status: 503 });
  }
}
