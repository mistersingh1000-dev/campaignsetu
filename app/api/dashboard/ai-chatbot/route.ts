import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_NAME, verifySession } from "@/lib/auth";
import { findUser, getDb } from "@/lib/db";
import { AI_CHAT_PROVIDERS, AiChatError, callAiChat, creditBalance, getAiChatSettings, isProvider, platformAi, saveAiChatSettings, systemPrompt } from "@/lib/ai-chat";
import { getAiKey, listAiKeys, removeAiKey, storeAiKey } from "@/lib/ai-keys";
import { AI_CREDIT_PACKS, creditSalesOpen } from "@/lib/ai-credit-packs";

export const runtime = "nodejs";

async function ctx() {
  const jar = await cookies();
  const session = await verifySession(jar.get(COOKIE_NAME)?.value);
  const db = getDb();
  return session && db ? { userId: session.sub, db } : null;
}

async function state(db: NonNullable<ReturnType<typeof getDb>>, userId: string) {
  const [settings, keys, balance] = await Promise.all([getAiChatSettings(db, userId), listAiKeys(db, userId), creditBalance(db, userId)]);
  return {
    settings,
    keys,
    balance,
    platformAvailable: Boolean(platformAi()),
    providers: AI_CHAT_PROVIDERS,
    // Packs are listed only while credits are on sale.
    packs: creditSalesOpen() ? AI_CREDIT_PACKS.map(({ id, name, credits, price }) => ({ id, name, credits, price })) : [],
  };
}

export async function GET() {
  const c = await ctx();
  if (!c) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  return NextResponse.json(await state(c.db, c.userId), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const c = await ctx();
  if (!c) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  if (origin && req.headers.get("origin") && req.headers.get("origin") !== new URL(origin).origin) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "");
  try {
    if (action === "save") {
      await saveAiChatSettings(c.db, c.userId, {
        enabled: body.enabled === true,
        source: body.source === "credits" ? "credits" : "own_key",
        provider: isProvider(body.provider) ? body.provider : null,
        businessInfo: String(body.businessInfo || ""),
        language: String(body.language || "Hinglish"),
      });
    } else if (action === "connect_key") {
      if (!isProvider(body.provider)) return NextResponse.json({ error: "AI chunein." }, { status: 400 });
      const key = String(body.key || "").trim();
      if (!/^[\x21-\x7e]{20,400}$/.test(key)) return NextResponse.json({ error: "API key poori paste karein." }, { status: 400 });
      // A tiny real call proves the key works with the chat model before it is saved.
      await callAiChat(body.provider, key, "Reply with OK.", "Hi");
      await storeAiKey(c.db, c.userId, body.provider, key);
    } else if (action === "remove_key") {
      if (isProvider(body.provider)) await removeAiKey(c.db, c.userId, body.provider);
    } else if (action === "test") {
      const s = await getAiChatSettings(c.db, c.userId);
      const user = await findUser(c.db, c.userId);
      const key = s.source === "credits" ? platformAi() : await getAiKey(c.db, c.userId, s.provider || undefined);
      if (!key) return NextResponse.json({ error: s.source === "credits" ? "Site par AI credits abhi chalu nahi hain." : "Pehle apni AI key jodein." }, { status: 400 });
      const reply = await callAiChat(key.provider, key.apiKey, systemPrompt({ ...s, businessInfo: String(body.businessInfo ?? s.businessInfo) }, user?.company_name || user?.name || ""), String(body.message || "Hi, price kya hai?").slice(0, 500));
      return NextResponse.json({ ...(await state(c.db, c.userId)), testReply: reply });
    } else {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
    return NextResponse.json(await state(c.db, c.userId));
  } catch (e: any) {
    if (e instanceof AiChatError) return NextResponse.json({ error: e.message }, { status: 400 });
    return NextResponse.json({ error: "Save nahi ho paya. Dobara try karein." }, { status: 500 });
  }
}
