import { redirect } from "next/navigation";

// Embedded Signup is no longer offered; customers connect manually with the setup guide.
export default function EmbeddedSignupPage() {
  redirect("/api-setup");
}
