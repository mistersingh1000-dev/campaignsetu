import type { Metadata } from "next";
import ListingWizard from "@/components/maps/ListingWizard";

export const metadata: Metadata = { title: "Google Maps listing" };

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  return <ListingWizard id={(await params).id} />;
}
