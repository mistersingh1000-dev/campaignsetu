import Link from "next/link";
import { services } from "@/lib/services";
import { Icon } from "./Icons";
import Reveal from "./Reveal";

export default function ServicesGrid() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {services.map((service, i) => {
        const Glyph = Icon[service.icon];
        const open = service.live && !service.draftOnly;
        return (
          <li key={service.title}>
            <Reveal delay={(i % 3) * 80} className="h-full">
              <div className={`card relative flex h-full gap-4 p-5 transition-colors ${service.href ? "hover:border-emerald/50" : ""}`}>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald/10 text-emerald">
                  <Glyph className="h-[22px] w-[22px]" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-[15px] font-semibold">
                      {/* The link covers the whole card. */}
                      {service.href ? <Link href={service.href} className="after:absolute after:inset-0 after:rounded-3xl">{service.title}</Link> : service.title}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        open ? "bg-emerald text-white" : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {open ? "Available" : service.live ? "Make a draft now" : "Coming soon"}
                    </span>
                  </div>
                  <p className="muted mt-1.5 text-sm leading-relaxed">{service.desc}</p>
                </div>
              </div>
            </Reveal>
          </li>
        );
      })}
    </ul>
  );
}
