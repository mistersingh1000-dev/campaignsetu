import { redirect } from "next/navigation";

/** Click-to-WhatsApp ads are now built in the Ad Maker. */
export default function CtwaAdsPage() {
  redirect("/dashboard/ad-maker");
}
