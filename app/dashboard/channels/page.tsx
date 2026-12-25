import SocialChannelsHub from "@/components/SocialChannelsHub";
import ManualApiConnect from "@/components/ManualApiConnect";
import Link from "next/link";
import { guideParts } from "@/lib/manual-guide";
import { Icon } from "@/components/Icons";

export const metadata = {
  title: "Channels — WhatsApp Connection",
  description: "Connect your own WhatsApp Business Platform account with your Meta app credentials.",
};

export default function ChannelsPage() {
  return (
    <section className="px-4 py-6 md:px-8 md:py-8">
      <div className="rounded-[28px] bg-gradient-to-r from-[#0d9f67] to-[#10b981] p-7 text-white shadow-xl">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white/75">Channels</p>
        <h1 className="mt-2 text-3xl font-bold">WhatsApp Connection</h1>
        <p className="mt-2 text-white/85">Apne Meta app ki details paste karke WhatsApp API connect karein. Saare messages aur leads CRM me aayenge.</p>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-3xl border-2 border-emerald/70 bg-emerald/[0.04] p-6">
          <div className="flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald/10 text-emerald"><Icon.key className="h-6 w-6" /></span>
            <div>
              <p className="text-lg font-bold">Manual API Connect</p>
              <p className="muted mt-1 text-sm">Apna Meta app, apna number, apna token</p>
            </div>
          </div>
          <div className="mt-5"><ManualApiConnect /></div>
        </div>

        <div className="rounded-3xl border p-6" style={{ borderColor: "var(--line)" }}>
          <p className="text-lg font-bold">Setup kaise karein</p>
          <p className="muted mt-1 text-sm">{guideParts.length} parts, lagbhag 20-30 minute. Har click guide me likha hai.</p>
          <ol className="mt-4 space-y-2 text-sm">
            {guideParts.map((p) => (
              <li key={p.id}><Link href={`/api-setup#${p.id}`} className="hover:text-emerald hover:underline">{p.title}</Link></li>
            ))}
          </ol>
          <Link href="/api-setup" className="btn-primary mt-5 inline-flex">Poori guide kholein</Link>
        </div>
      </div>

      <div className="mt-8 rounded-3xl border p-6 md:p-8" style={{ borderColor: "var(--line)" }}>
        <h2 className="text-2xl font-bold">Already using WhatsApp Business App?</h2>
        <span className="mt-3 inline-flex rounded-full bg-emerald/15 px-3 py-1 text-xs font-bold text-emerald">COEXISTENCE</span>
        <p className="muted mt-4 max-w-3xl text-sm leading-relaxed">Agar number abhi WhatsApp Business app me chal raha hai, to manual API par lane se pehle support se baat karein. Bina soche WhatsApp account delete na karein, purani chats chali jayengi.</p>
      </div>

        <div className="mt-10"><SocialChannelsHub /></div>  </section>
  );
}
