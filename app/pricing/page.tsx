import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import PricingCards from "@/components/PricingCards";
import FaqAccordion from "@/components/FaqAccordion";
import SectionHeading from "@/components/SectionHeading";
import { Icon } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Pricing — WhatsApp Cloud API Platform Plans",
  description:
    "Platform subscription plans for Las Media Agency. Meta usage charges, if applicable, are separate from the platform subscription.",
};

const compare = [
  "Manual API connect with setup guide",
  "Conversation inbox & contacts",
  "Bulk CSV contact import with consent tracking",
  "Meta-approved template campaigns",
  "Tag-segmented broadcasts",
  "Keyword chatbot & fallback automations",
  "Signed webhook processing",
  "Account analytics",
];

export default function PricingPage() {
  return (
    <>
      <PageHeader
        eyebrow="Pricing"
        title={<>Choose your <span className="gradient-text">platform plan</span></>}
        subtitle="Subscribe to the dashboard, manual API connect, CRM, campaigns and automation platform. Meta WhatsApp usage charges are separate and depend on the customer's own WhatsApp Business Account usage."
      />
      <section className="container-px pt-8">
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm" role="status">
          WhatsApp onboarding and messaging are being prepared. Meta approval and account eligibility affect availability. Contact us before purchasing for the current launch status.
        </div>
      </section>
      <section className="container-px pt-12">
        <div className="flex flex-col items-center justify-between gap-5 rounded-3xl border border-emerald/40 bg-gradient-to-r from-emerald/[0.10] to-transparent p-6 sm:flex-row sm:p-8">
          <div>
            <h2 className="font-display text-xl font-semibold sm:text-2xl">Try the dashboard for 7 days</h2>
            <p className="muted mt-2 max-w-xl text-sm leading-relaxed">
              Create an account, explore the dashboard and connect your own WhatsApp API with the step-by-step guide. Real-message availability still depends on a valid Meta account, number, permissions and messaging rules.
            </p>
          </div>
          <a href="/signup" className="btn-primary shrink-0">Start free trial</a>
        </div>
      </section>

      <section className="container-px py-12">
        <PricingCards />
        <p className="muted mx-auto mt-8 max-w-2xl text-center text-xs">
          Prices are for Las Media Agency platform access. Meta may bill WhatsApp Business Platform usage separately. Secure online payment activates automatically when Razorpay is configured; manual UPI with admin verification remains available as a fallback.
        </p>
      </section>

      <section className="container-px py-12">
        <SectionHeading eyebrow="Included in the platform" title="Core automation capabilities" />
        <div className="mx-auto mt-10 grid max-w-4xl gap-3 sm:grid-cols-2">
          {compare.map((c) => (
            <div key={c} className="card flex items-center gap-3 p-4 text-sm">
              <Icon.check className="h-5 w-5 shrink-0 text-emerald" />
              {c}
            </div>
          ))}
        </div>
      </section>

      <section className="container-px py-16">
        <SectionHeading eyebrow="Billing FAQ" title="Good to know" />
        <div className="mt-12"><FaqAccordion /></div>
      </section>
    </>
  );
}
