import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import SectionHeading from "@/components/SectionHeading";
import { beforeYouStart, guideFaq, guideParts } from "@/lib/manual-guide";

export const metadata: Metadata = {
  title: "WhatsApp API Setup Guide — Manual Connect, Step by Step",
  description:
    "Click-by-click guide: create your own Meta app, add your WhatsApp number, generate a permanent token, paste it into Las Media Agency, set up webhooks and publish the app.",
};

export default function ApiSetupPage() {
  let n = 0;
  return (
    <>
      <PageHeader
        eyebrow="WhatsApp API Setup Guide"
        title={<>Apna WhatsApp API <span className="gradient-text">khud connect karein</span></>}
        subtitle="Har step me likha hai kaunsa link kholna hai, kya khulega, kahan click karna hai aur kya copy karke kahan paste karna hai. Lagbhag 20-30 minute lagenge."
      />

      <section className="container-px py-12">
        <div className="mx-auto max-w-3xl">
          <div className="card p-6">
            <h2 className="font-display text-lg font-semibold">Shuru karne se pehle ye ready rakhein</h2>
            <ul className="muted mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed">
              {beforeYouStart.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </div>
          <nav className="mt-6 grid gap-2 sm:grid-cols-2" aria-label="Guide parts">
            {guideParts.map((p) => (
              <a key={p.id} href={`#${p.id}`} className="rounded-xl border px-4 py-3 text-sm font-medium hover:border-emerald" style={{ borderColor: "var(--line)" }}>{p.title}</a>
            ))}
          </nav>
        </div>
      </section>

      {guideParts.map((part) => (
        <section key={part.id} id={part.id} className="scroll-mt-24 border-t container-px py-12" style={{ borderColor: "var(--line)" }}>
          <SectionHeading eyebrow={part.title.split(":")[0]} title={part.title.split(":").slice(1).join(":").trim()} subtitle={part.intro} />
          <div className="mx-auto mt-8 max-w-3xl space-y-4">
            {part.steps.map((step) => {
              n += 1;
              return (
                <div key={step.title} className="card p-5">
                  <div className="flex gap-4">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald/15 text-sm font-bold text-emerald">{n}</span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-base font-semibold">{step.title}</h3>
                      {step.link && (
                        <a href={step.link.href} target={step.link.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="mt-2 inline-flex break-all rounded-lg bg-emerald/10 px-3 py-1.5 text-sm font-medium text-emerald hover:underline">
                          Link kholein: {step.link.label} ↗
                        </a>
                      )}
                      <ol className="muted mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
                        {step.points.map((pt) => <li key={pt} className="break-words">{pt}</li>)}
                      </ol>
                      {step.copy && (
                        <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/[0.07] px-3 py-2 text-xs font-medium text-amber-600 dark:text-amber-200">
                          Copy karke notepad me rakhein: {step.copy}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <section className="border-t container-px py-12" style={{ borderColor: "var(--line)" }}>
        <SectionHeading eyebrow="Connect hone ke baad" title="CRM aur chatbot apne aap chalenge" />
        <div className="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-3">
          {[
            ["Leads CRM me", "Facebook/Instagram lead form, WhatsApp, Messenger aur Instagram DM — har naya contact Lead CRM me aata hai."],
            ["Auto reply chatbot", "Automation me keyword rules banayein. Customer ka message aate hi chatbot jawab deta hai (buttons ke saath)."],
            ["Inbox + campaigns", "Saari chats ek Inbox me, approved templates se campaigns, aur Message Usage me kharcha."],
          ].map(([k, v]) => (
            <div key={k} className="card p-5"><h3 className="font-display text-base font-semibold">{k}</h3><p className="muted mt-2 text-sm leading-relaxed">{v}</p></div>
          ))}
        </div>
        <div className="pt-8 text-center"><Link href="/dashboard/channels" className="btn-primary inline-flex">Dashboard me connect karein</Link></div>
      </section>

      <section className="border-t container-px py-12" style={{ borderColor: "var(--line)" }}>
        <SectionHeading eyebrow="Problem aa rahi hai?" title="Common sawal" />
        <div className="mx-auto mt-8 max-w-3xl space-y-4">
          {guideFaq.map((item) => (
            <div key={item.q} className="card p-5"><h3 className="font-display text-base font-semibold">{item.q}</h3><p className="muted mt-2 text-sm leading-relaxed">{item.a}</p></div>
          ))}
          <p className="muted text-center text-sm">Phir bhi atak gaye? <Link href="/contact" className="text-emerald hover:underline">Support se baat karein</Link>.</p>
        </div>
      </section>
    </>
  );
}
