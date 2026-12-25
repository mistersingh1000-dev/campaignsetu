import type { Metadata } from "next";
import GoogleAdWizard from "@/components/google-ads/GoogleAdWizard";

export const metadata: Metadata = { title: "Google ad banayein" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <GoogleAdWizard channel="search" id={(await params).id} />;
}
