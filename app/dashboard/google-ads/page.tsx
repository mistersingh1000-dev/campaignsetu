import type { Metadata } from "next";
import GoogleAdHome from "@/components/google-ads/GoogleAdHome";

export const metadata: Metadata = { title: "Google Ads", description: "Create Google ads from your phone." };

export default function Page() {
  return <GoogleAdHome channel="search" />;
}
