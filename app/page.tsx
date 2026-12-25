import Link from "next/link";
import HeroChat from "@/components/HeroChat";
import FeaturesGrid from "@/components/FeaturesGrid";
import ServicesGrid from "@/components/ServicesGrid";
import SignupFlow from "@/components/SignupFlow";
import PricingCards from "@/components/PricingCards";
import FaqAccordion from "@/components/FaqAccordion";
import ContactForm from "@/components/ContactForm";
import SectionHeading from "@/components/SectionHeading";
import Reveal from "@/components/Reveal";
import { Icon } from "@/components/Icons";

const trust = [
  "Built for the WhatsApp Business Platform",
  "Customer-owned WhatsApp accounts",
  "Signed webhook processing",
  "Dashboard & conversation inbox",
];

export default function HomePage() {
  return (
    <>
      <section className="container-px pt-6">
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm" role="status">
          WhatsApp onboarding and messaging are being prepared. Availability depends on Meta approval and account eligibility. Contact us before purchasing for the current launch status.
        </div>
      </section>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-radial-glow" />
        <div className="pointer-events-none absolute inset-0 -z-10 bg-grid-dark [mask-image:radial-gradient(70%_50%_at_50%_0%,black,transparent)] [background-size:42px_42px]" />
        <div className="container-px grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <Reveal>
              <span className="eyebrow">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
                All-in-One Digital Growth Platform
              </span>
            </Reveal>
            <Reveal delay={80}>
              <h1 className="mt-5 font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
                Grow your whole business <span className="gradient-text">from one place</span>
              </h1>
            </Reveal>
            <Reveal delay={160}>
              <p className="muted mt-5 max-w-xl text-base leading-relaxed sm:text-lg">
                WhatsApp API, CRM, Facebook and Instagram ads, Google Maps listing, social media posting, website building and Android app building work together in a single dashboard. You can prepare Google and YouTube ads now and publish them once Google sign-in opens.
              </p>
            </Reveal>
            <Reveal delay={240}>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/signup" className="btn-primary">
                  Start 7-day free trial <Icon.arrow className="h-4 w-4" />
                </Link>
                <Link href="/pricing" className="btn-ghost">
                  View pricing
                </Link>
              </div>
            </Reveal>
            <Reveal delay={320}>
              <ul className="mt-9 grid max-w-lg grid-cols-2 gap-3">
                {trust.map((t) => (
                  <li key={t} className="flex items-center gap-2 text-sm">
                    <Icon.check className="h-4 w-4 shrink-0 text-emerald" />
                    <span className="muted">{t}</span>
                  </li>
                ))}
              </ul>
              <p className="muted mt-5 max-w-xl text-xs leading-relaxed">
                Facebook credentials and verification codes are entered only in Meta-hosted flows when Meta requests them. We do not ask customers to send Facebook passwords, OTPs, access tokens, or card PINs to us.
              </p>
            </Reveal>
          </div>

          <Reveal delay={200} className="lg:justify-self-end">
            <HeroChat />
          </Reveal>
        </div>

        <div className="border-y py-5" style={{ borderColor: "var(--line)" }}>
          <div className="container-px flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm muted">
            <span className="text-xs uppercase tracking-[0.18em]">Compatible with Meta Cloud API</span>
            <span className="hidden h-4 w-px bg-current opacity-20 sm:block" />
            <span>Webhooks</span>
            <span>Template sending</span>
            <span>Contacts</span>
            <span>Conversation inbox</span>
            <span>Account analytics</span>
          </div>
        </div>
      </section>

      <section id="services" className="container-px py-16">
        <SectionHeading
          eyebrow="All-in-one services"
          title={<>Everything your business needs, <span className="gradient-text">in one dashboard</span></>}
          subtitle="Ads, listings, social media, websites, apps and customer messages. Google and YouTube ads can be saved as drafts for now. Coming soon means we are still building it."
        />
        <div className="mt-12">
          <ServicesGrid />
        </div>
      </section>

      <section className="container-px py-12">
        <SectionHeading
          eyebrow="Platform capabilities"
          title={<>The core tools needed to <span className="gradient-text">connect and support customers</span></>}
          subtitle="These are the capabilities currently implemented in the platform. Campaign automation, AI workflows and advanced template management can be added as the next product phase."
        />
        <div className="mt-12">
          <FeaturesGrid limit={6} />
        </div>
        <div className="mt-8 text-center">
          <Link href="/features" className="btn-ghost">
            See platform capabilities <Icon.arrow className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="container-px py-16">
        <SectionHeading
          eyebrow="Manual API Connect"
          title="Connect your own WhatsApp API in 6 parts"
          subtitle="Create your Meta app, add your number, generate a permanent token and paste it in the dashboard. Leads and messages then flow into the built-in CRM with chatbot auto replies."
        />
        <div className="mt-12">
          <SignupFlow />
        </div>
        <div className="mt-8 text-center">
          <Link href="/api-setup" className="btn-primary">
            Open setup guide <Icon.arrow className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="container-px py-16">
        <SectionHeading
          eyebrow="Platform pricing"
          title="Choose your plan"
          subtitle="Platform subscription pricing is separate from any usage or conversation charges billed under Meta's WhatsApp Business Platform pricing."
        />
        <div className="mt-12">
          <PricingCards />
        </div>
      </section>

      <section className="container-px py-16">
        <SectionHeading eyebrow="FAQ" title="Questions, answered" />
        <div className="mt-12">
          <FaqAccordion />
        </div>
      </section>

      <section className="container-px py-16">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading
              center={false}
              eyebrow="Talk to us"
              title="Request a demo"
              subtitle="Tell us about your business and WhatsApp use case. We can guide you through the account, number and onboarding requirements."
            />
            <div className="mt-6 space-y-3 text-sm">
              <p className="flex items-center gap-3">
                <Icon.inbox className="h-5 w-5 text-emerald" /> WhatsApp onboarding support
              </p>
              <p className="flex items-center gap-3">
                <Icon.shield className="h-5 w-5 text-emerald" /> Manual API connect with setup guide
              </p>
              <p className="flex items-center gap-3">
                <Icon.bolt className="h-5 w-5 text-emerald" /> Guided API and webhook setup
              </p>
            </div>
          </div>
          <ContactForm />
        </div>
      </section>
    </>
  );
}
