import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { blob } from "@/lib/social-request";
import { runDuePosts } from "@/lib/social-queue";
import { cleanUploads, storageReady } from "@/lib/social-uploads";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Called by the schedule in vercel.json. Vercel sends CRON_SECRET with each call. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") || "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  const db = getDb();
  if (!db) return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  const worked = await runDuePosts(db, { blob });
  const removed = storageReady() ? await cleanUploads(db, blob) : 0;
  return NextResponse.json({ worked, removed });
}
