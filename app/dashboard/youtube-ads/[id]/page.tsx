import type { Metadata } from "next";
import GoogleAdWizard from "@/components/google-ads/GoogleAdWizard";

export const metadata: Metadata = { title: "YouTube ad banayein" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <GoogleAdWizard channel="youtube" id={(await params).id} />;
}
