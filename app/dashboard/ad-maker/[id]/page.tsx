import type { Metadata } from "next";
import AdWizard from "@/components/ads/AdWizard";

export const metadata: Metadata = { title: "Ad banayein" };

export default async function AdPage({ params }: { params: Promise<{ id: string }> }) {
  return <AdWizard id={(await params).id} />;
}
