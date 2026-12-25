import type { Metadata } from "next";
import AdHome from "@/components/ads/AdHome";

export const metadata: Metadata = { title: "Ad Maker", description: "Create Facebook and Instagram ads from your phone." };

export default function AdMakerPage() {
  return <AdHome />;
}
