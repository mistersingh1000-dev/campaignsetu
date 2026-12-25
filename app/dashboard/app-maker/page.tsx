import type { Metadata } from "next";
import AppHome from "@/components/apps/AppHome";

export const metadata: Metadata = { title: "App Maker", description: "Build an Android app and publish it on Google Play, step by step." };

export default function AppMakerPage() {
  return <AppHome />;
}
