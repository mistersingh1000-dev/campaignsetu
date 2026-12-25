import type { Metadata } from "next";
import ListingHome from "@/components/maps/ListingHome";

export const metadata: Metadata = { title: "Google Maps", description: "Put your shop or office on Google Maps." };

export default function GoogleMapsPage() {
  return <ListingHome />;
}
