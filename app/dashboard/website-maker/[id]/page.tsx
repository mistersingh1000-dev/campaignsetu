import type { Metadata } from "next";
import WebsiteMaker from "@/components/website/WebsiteMaker";

export const metadata: Metadata = { title: "Website banayein" };

export default async function WebsitePage({ params }: { params: Promise<{ id: string }> }) {
  return <WebsiteMaker id={(await params).id} />;
}
