import type { AppUser } from "@/lib/db";
import { decryptCredential } from "@/lib/credential-crypto";
import { providerMessagingToken, providerModeEnabled } from "@/lib/meta-provider";

export function whatsappApiToken(user: Pick<AppUser, "wa_token"> & { wa_connection_mode?: string | null }): string | null {
  // Manually connected customers always use the token from their own Meta app.
  if (user.wa_connection_mode !== "manual" && providerModeEnabled()) {
    return providerMessagingToken();
  }
  return decryptCredential(user.wa_token);
}
