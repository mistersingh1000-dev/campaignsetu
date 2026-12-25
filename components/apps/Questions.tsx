"use client";

import { hintClass, inputClass } from "@/components/ads/shared";
import { list, text, type Brief, type BriefStep } from "@/lib/maker/brief";

const tone = (on: boolean) => (on ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-500/10" : "border-slate-300 bg-white dark:border-white/20 dark:bg-white/5");

/** Draws one screen of questions from its data. */
export default function Questions({ step, brief, onChange }: { step: BriefStep; brief: Brief; onChange: (change: Brief) => void }) {
  return (
    <div className="space-y-7">
      {step.fields.map((field) => {
        if (field.kind === "files") return null;
        if (field.kind === "text" || field.kind === "area") {
          const props = { className: inputClass, placeholder: field.placeholder, maxLength: field.max, value: text(brief, field.id), onChange: (e: { target: { value: string } }) => onChange({ [field.id]: e.target.value }) };
          return (
            <label key={field.id} className="block font-semibold">
              {field.label}
              {field.hint && <span className={`block font-normal ${hintClass}`}>{field.hint}</span>}
              {field.kind === "area" ? <textarea rows={6} {...props} /> : <input type={field.input || "text"} inputMode={field.input} {...props} />}
            </label>
          );
        }
        const many = field.kind === "many";
        const chosen = many ? list(brief, field.id) : [text(brief, field.id)];
        const toggle = (id: string) => onChange({ [field.id]: !many ? id : chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id] });
        return (
          <fieldset key={field.id}>
            <legend className={field.label ? "font-semibold" : "sr-only"}>{field.label || step.title}</legend>
            {field.hint && <p className={hintClass}>{field.hint}</p>}
            <div className={`grid gap-2.5 ${field.label ? "mt-2" : ""} ${field.options.some((o) => o.detail) ? "" : "grid-cols-2"}`}>
              {field.options.map((option) => {
                const on = chosen.includes(option.id);
                return (
                  <label key={option.id} className={`flex min-h-[52px] cursor-pointer items-start gap-3 rounded-xl border p-3.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-500 ${tone(on)}`}>
                    <input type={many ? "checkbox" : "radio"} name={field.id} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-600" checked={on} onChange={() => toggle(option.id)} />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-medium">{option.label}</span>
                      {option.detail && <span className={`mt-0.5 block ${hintClass}`}>{option.detail}</span>}
                      {option.colors && <span aria-hidden className="mt-2 flex gap-1.5">{option.colors.map((c) => <span key={c} className="h-6 w-6 rounded-full border border-black/10" style={{ background: c }} />)}</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
