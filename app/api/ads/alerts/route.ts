import { adsRoute } from "@/lib/ads-request";
import { AdStoreError } from "@/lib/ad-store";
import { getAlertSettings, saveAlertSettings } from "@/lib/lead-alerts";

export const runtime = "nodejs";

export async function GET(req: Request) {
  return adsRoute(req, async ({ db, user }) => ({ alerts: await getAlertSettings(db, user.email) }));
}

export async function POST(req: Request) {
  return adsRoute(req, async ({ db, user }) => {
    const input = await req.json().catch(() => ({}));
    try {
      return { alerts: await saveAlertSettings(db, user, input) };
    } catch (error: any) {
      throw new AdStoreError(error?.message || "Alert save nahi hua.");
    }
  });
}
