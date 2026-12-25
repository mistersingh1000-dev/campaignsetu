import { removeGoogleConnection } from "@/lib/google-oauth";
import { socialRoute } from "@/lib/social-request";

export const runtime = "nodejs";

export async function DELETE(req: Request) {
  return socialRoute(req, ({ db, user }) => removeGoogleConnection(db, user.email, "youtube"), false);
}
