import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import {
  customerRates,
  estimateUsage,
  getMessageRates,
  listMonthUsage,
  monthKey,
  saveMessageRates,
} from "@/lib/message-usage";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const db = getDb();
  if (!db) return NextResponse.json({ error: "Database unavailable." }, { status: 503 });

  const requested = new URL(req.url).searchParams.get("month") || "";
  const month = /^\d{4}-\d{2}$/.test(requested) ? requested : monthKey();
  try {
    const [rates, rows] = await Promise.all([getMessageRates(db), listMonthUsage(db, month)]);
    const customers = rows
      .map((r) => ({ ...r, ...estimateUsage(r, rates) }))
      .sort((a, b) => b.customerCharge - a.customerCharge);
    const totals = customers.reduce(
      (t, c) => ({ metaCost: t.metaCost + c.metaCost, customerCharge: t.customerCharge + c.customerCharge, margin: t.margin + c.margin }),
      { metaCost: 0, customerCharge: 0, margin: 0 }
    );
    return NextResponse.json(
      { month, rates, customerRates: customerRates(rates), customers, totals },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "failed" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site || req.headers.get("origin") !== new URL(site).origin) {
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  }
  const db = getDb();
  if (!db) return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  try {
    const rates = await saveMessageRates(db, await req.json(), session.sub);
    return NextResponse.json({ rates, customerRates: customerRates(rates) });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Unable to save rates." }, { status: 400 });
  }
}
