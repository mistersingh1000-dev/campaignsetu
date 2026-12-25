import { NextResponse } from "next/server";
import type { Firestore } from "firebase-admin/firestore";
import type { AppUser } from "../db";
import { crmRequestContext } from "../crm-request-context";
import { AiError } from "./ai";
import { CodeError } from "./code";
import { MakerError } from "./store";

type Work = (ctx: { db: Firestore; user: AppUser }) => Promise<unknown>;

const FAILED = "Abhi ye kaam nahi hua. Thodi der baad try karein.";

/** The message for the customer, and the status it is sent with. */
export function makerProblem(error: any): { message: string; status: number } {
  if (error instanceof MakerError || error instanceof AiError) return { message: error.message, status: error.status };
  if (error instanceof CodeError) return { message: error.message, status: 422 };
  console.error("Maker request failed", error?.message || error);
  return { message: FAILED, status: 503 };
}

/** Signs in the caller, blocks cross-site writes and turns known errors into messages. */
export async function makerRoute(req: Request, work: Work) {
  const context = await crmRequestContext();
  if (context.error) return context.error;
  if (req.method !== "GET") {
    const site = process.env.NEXT_PUBLIC_SITE_URL;
    if (!site || req.headers.get("origin") !== new URL(site).origin) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  try {
    const data = await work({ db: context.db!, user: context.user! });
    return data instanceof Response ? data : NextResponse.json(data ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const { message, status } = makerProblem(error);
    return NextResponse.json({ error: message }, { status });
  }
}
