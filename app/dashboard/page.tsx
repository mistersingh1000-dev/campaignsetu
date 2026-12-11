import type { Metadata } from "next";
import DashboardDemo from "@/components/DashboardDemo";
import DashboardOverview from "@/components/DashboardOverview";
import TrialBanner from "@/components/TrialBanner";
import PendingOrderBanner from "@/components/PendingOrderBanner";
import ConnectNumber from "@/components/ConnectNumber";

export const metadata: Metadata = {
  title: "Dashboard — CRM, Inbox & Analytics",
  description: "Your leads, pipeline, follow-ups and WhatsApp conversations in one CRM workspace.",
};

export default function DashboardPage() {
  return (
    <section className="dash-page">
      <PendingOrderBanner />
      <TrialBanner />
      <DashboardOverview />

      <div className="mt-8">
        <ConnectNumber />
      </div>

      <div className="mt-8">
        <DashboardDemo />
      </div>
    </section>
  );
}
