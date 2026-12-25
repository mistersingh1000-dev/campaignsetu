import { services } from "@/lib/services";
import { Icon } from "./Icons";
import Reveal from "./Reveal";

export default function ServicesGrid() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {services.map((service, i) => {
        const Glyph = Icon[service.icon];
        return (
          <li key={service.title}>
            <Reveal delay={(i % 3) * 80} className="h-full">
              <div className="card flex h-full gap-4 p-5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald/10 text-emerald">
                  <Glyph className="h-[22px] w-[22px]" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-[15px] font-semibold">{service.title}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        service.live ? "bg-emerald text-white" : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {service.live ? "Available" : "Coming soon"}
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
