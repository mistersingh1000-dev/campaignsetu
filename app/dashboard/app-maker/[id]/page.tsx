import type { Metadata } from "next";
import AppProject from "@/components/apps/AppProject";

export const metadata: Metadata = { title: "App banayein" };

export default async function AppProjectPage({ params }: { params: Promise<{ id: string }> }) {
  return <AppProject id={(await params).id} />;
}
