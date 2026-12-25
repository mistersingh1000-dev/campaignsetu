import type { Metadata } from "next";
import GoogleAdHome from "@/components/google-ads/GoogleAdHome";

export const metadata: Metadata = { title: "YouTube Ads", description: "Create YouTube ads from your phone." };

export default function Page() {
  return <GoogleAdHome channel="youtube" />;
}
