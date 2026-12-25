import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import FaqAccordion from "@/components/FaqAccordion";

export const metadata: Metadata = {
  title: "FAQ — Social Automation & WhatsApp Business API Guide | LAS Media Agency",
  description:
    "Step-by-step guide to connect Facebook and Instagram for automation on LAS Media Agency, plus answers about the WhatsApp Business API, manual API connect, and CRM integration.",
};

export default function FaqPage() {
  return (
    <>
      <PageHeader
        eyebrow="FAQ"
        title={
          <>
            Questions, <span className="gradient-text">answered</span>
          </>
        }
        subtitle="How to connect Facebook and Instagram for automation on LAS Media Agency, plus everything you need to know about the official WhatsApp Business API."
      />

      <section className="container-px pt-12 pb-4">
        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            How to Connect Facebook and Instagram for Automation
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Follow these steps to connect your Facebook Pages and Instagram Business account to LAS Media Agency:
          </p>
          <ol className="mt-5 list-decimal space-y-3 pl-5 text-sm leading-6 text-slate-700">
            <li>
              <strong>Log in:</strong> Sign in at{" "}
              <Link href="/login" className="font-medium text-emerald-600 underline">
                lasmediaagency.online/login
              </Link>{" "}
              using your LAS Media Agency account (Admin or Customer account with Social Access).
            </li>
            <li>
              <strong>Create your token:</strong> Follow{" "}
              <Link href="/api-setup#social" className="font-medium text-emerald-600 underline">Part 8 of the setup guide</Link>{" "}
              to link Instagram to your Facebook Page and create a permanent token in your own Meta app.
            </li>
            <li>
              <strong>Open Social Media Manager:</strong> Go to{" "}
              <Link href="/dashboard/social" className="font-medium text-emerald-600 underline">
                Social Media Manager (/dashboard/social)
              </Link>{" "}
              from the dashboard sidebar.
            </li>
            <li>
              <strong>Connect:</strong> Under <strong>Accounts</strong>, paste the token. Every Page on that token and its Instagram account are added.
            </li>
            <li>
              <strong>Post:</strong> Create a post, reel or story, or use bulk upload, and choose to publish now or on a schedule.
            </li>
          </ol>
        </div>
      </section>

      <section className="container-px py-12">
        <FaqAccordion />
      </section>
    </>
  );
}
