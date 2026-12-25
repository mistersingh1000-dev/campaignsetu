import type { Metadata } from "next";
import WebsiteHome from "@/components/website/WebsiteHome";

export const metadata: Metadata = { title: "Website Maker", description: "Answer a few questions, get a website, put it on your own domain." };

export default function WebsiteMakerPage() {
  return <WebsiteHome />;
}
