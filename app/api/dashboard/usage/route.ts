import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_NAME, verifySession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { customerRates, estimateUsage, getMessageRates, listUserUsage } from "@/lib/message-usage";

export const runtime = "nodejs";

export async function GET() {
  const jar = await cookies();
  const session = await verifySession(jar.get(COOKIE_NAME)?.value);
  if (!session) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });

  const db = getDb();
  if (!db) return NextResponse.json({ error: "no_db" }, { status: 501 });

  try {
    const [rates, months] = await Promise.all([getMessageRates(db), listUserUsage(db, session.sub, 6)]);
    // Customers see only their own price per message, never Meta's base price or the margin.
    return NextResponse.json(
      {
        currency: rates.currency,
        pricePerMessage: customerRates(rates),
        months: months.map((m) => ({ ...m, estimatedCharge: estimateUsage(m, rates).customerCharge })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "failed" }, { status: 500 });
  }
}
