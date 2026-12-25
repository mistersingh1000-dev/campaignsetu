import { adsRoute } from "@/lib/ads-request";
import { AdStoreError, adGraph, getAdConnection } from "@/lib/ad-store";
import { connectFacebookPageManually } from "@/lib/facebook-lead-onboarding";
import { decryptCredential } from "@/lib/credential-crypto";
import { CrmPlanError } from "@/lib/crm-plans";
import { isAppSecret } from "@/lib/manual-connect";

export const runtime = "nodejs";

const PROBLEM: Record<string, string> = {
  page_token_invalid: "Is Page ka access nahi mila. System user ko Page par Full control dein.",
  page_workspace_conflict: "Ye Page kisi aur account se connected hai. Support se baat karein.",
  subscription_failed: "Page ki leads CRM se nahi judi. Token me leads_retrieval aur pages_manage_metadata permission check karein.",
};

/** One tap: sends this Page's lead forms and messages into the CRM. */
export async function POST(req: Request) {
  return adsRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    const pageId = String(input.pageId || "");
    const connection = await getAdConnection(db, user.email);
    if (!connection.pages.some((p) => p.id === pageId)) throw new AdStoreError("Ye Page aapki list me nahi hai.");
    const appSecret = String(input.appSecret || "").trim() || decryptCredential(user.wa_app_secret || null) || "";
    if (!isAppSecret(appSecret)) throw new AdStoreError("App Secret 32 characters ka hota hai (App settings → Basic → Show).");
    const link = await adGraph(db, user.email);
    if (!link) throw new AdStoreError("Pehle ad account connect karein.");
    const page = await link.graph(`${pageId}?fields=access_token`);
    if (!page?.access_token) throw new AdStoreError(PROBLEM.page_token_invalid);
    try {
      await connectFacebookPageManually(db, user.email, { pageId, pageToken: page.access_token, appSecret });
    } catch (error: any) {
      if (error instanceof CrmPlanError) throw new AdStoreError(error.message, 402);
      if (PROBLEM[error?.message]) throw new AdStoreError(PROBLEM[error.message], 409);
      throw error;
    }
    return { connection: await getAdConnection(db, user.email) };
  });
}
