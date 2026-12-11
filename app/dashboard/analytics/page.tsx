import type { Metadata } from "next";
import AnalyticsDashboard from "@/components/AnalyticsDashboard";

export const metadata: Metadata = {
  title: "Analytics — CampaignSetu",
  description: "Your chat analytics and metrics",
};

export default function AnalyticsPage() {
  return (
    <div className="dash-page">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight md:text-[28px]">Analytics</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Conversation, contact and message activity for your workspace.</p>
      </div>
      <AnalyticsDashboard />
    </div>
  );
}
