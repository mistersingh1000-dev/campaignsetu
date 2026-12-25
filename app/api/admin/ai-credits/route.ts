import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { getDb, findUser } from "@/lib/db";
import { addCredits, creditBalance } from "@/lib/ai-chat";

export const runtime = "nodejs";

/** Admin: give or remove AI credits for a customer (free trial credits, refunds, offline payments). */
export async function POST(req: Request) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const db = getDb();
  if (!db) return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  const amount = Math.trunc(Number(body.amount || 0));
  if (!email || !amount || Math.abs(amount) > 1_000_000) return NextResponse.json({ error: "Email and a non-zero amount are required." }, { status: 400 });
  if (!(await findUser(db, email))) return NextResponse.json({ error: "User not found." }, { status: 404 });
  const result = await addCredits(db, email, amount, String(body.reason || `Admin adjustment by ${(admin as any).sub || "admin"}`));
  return NextResponse.json({ email, balance: result.balance });
}

export async function GET(req: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const db = getDb();
  if (!db) return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  const email = String(new URL(req.url).searchParams.get("email") || "").trim().toLowerCase();
  if (!email) return NextResponse.json({ error: "email required" }, { status: 400 });
  return NextResponse.json({ email, balance: await creditBalance(db, email) });
}
