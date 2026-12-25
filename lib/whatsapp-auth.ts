import type { AppUser } from "@/lib/db";
import { decryptCredential } from "@/lib/credential-crypto";

/** Each workspace sends with the token from its own Meta app (manual API connect). */
export function whatsappApiToken(user: Pick<AppUser, "wa_token">): string | null {
  return decryptCredential(user.wa_token);
}
