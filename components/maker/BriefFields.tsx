"use client";

import { list, text, type Brief, type BriefField, type BriefOption, type BriefStep } from "@/lib/maker/brief";
import type { MakerProject } from "@/lib/maker/store";
import FileUpload from "./FileUpload";
import { choiceClass, hintClass, inputClass } from "./shared";

/** Small drawings for layout questions, so the customer can choose without knowing design words. */
const SKETCHES: Record<string, React.ReactNode> = {
  single: <><rect x="26" y="4" width="28" height="12" rx="2" /><rect x="26" y="19" width="28" height="9" rx="2" opacity=".5" /><rect x="26" y="31" width="28" height="9" rx="2" opacity=".5" /><rect x="26" y="43" width="28" height="9" rx="2" opacity=".5" /></>,
  multi: <><rect x="6" y="12" width="20" height="32" rx="2" /><rect x="30" y="12" width="20" height="32" rx="2" opacity=".6" /><rect x="54" y="12" width="20" height="32" rx="2" opacity=".35" /></>,
  full: <><rect x="4" y="6" width="72" height="44" rx="3" opacity=".35" /><rect x="14" y="22" width="40" height="5" rx="2" /><rect x="14" y="32" width="18" height="7" rx="3" /></>,
  split: <><rect x="6" y="18" width="30" height="5" rx="2" /><rect x="6" y="27" width="22" height="3" rx="1.5" opacity=".6" /><rect x="6" y="35" width="16" height="7" rx="3" /><rect x="42" y="8" width="32" height="40" rx="3" opacity=".35" /></>,
  center: <><rect x="16" y="17" width="48" height="5" rx="2" /><rect x="24" y="26" width="32" height="3" rx="1.5" opacity=".6" /><rect x="30" y="35" width="20" height="7" rx="3" /></>,
  cards: <><rect x="20" y="6" width="40" height="5" rx="2" />{[6, 30, 54].map((x) => <g key={x}><rect x={x} y="17" width="20" height="14" rx="2" opacity=".4" /><rect x={x} y="35" width="20" height="14" rx="2" opacity=".4" /></g>)}</>,
};

function Option({ option, on, many, onClick }: { option: BriefOption; on: boolean; many: boolean; onClick: () => void }) {
  return (
    <button type="button" role={many ? "checkbox" : "radio"} aria-checked={on} onClick={onClick} className={`${choiceClass(on)} flex min-h-[56px] w-full items-center gap-3 p-3.5`}>
      {option.sketch && <svg viewBox="0 0 80 56" aria-hidden className="h-14 w-20 shrink-0 rounded-lg bg-slate-100 fill-slate-600 dark:bg-white/10 dark:fill-slate-300">{SKETCHES[option.sketch]}</svg>}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{option.label}</span>
        {option.detail && <span className={`block ${hintClass}`}>{option.detail}</span>}
        {option.colors && <span aria-hidden className="mt-2 flex gap-1.5">{option.colors.map((c) => <span key={c} className="h-6 w-6 rounded-full border border-slate-300 dark:border-white/30" style={{ background: c }} />)}</span>}
      </span>
      <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center border-2 text-sm font-bold text-white ${many ? "rounded-md" : "rounded-full"} ${on ? "border-emerald-600 bg-emerald-600" : "border-slate-400"}`}>{on && "✓"}</span>
    </button>
  );
}

type Props = {
  step: BriefStep; brief: Brief; edit: (change: Brief) => void;
  /** Needed only by makers that take uploads. */
  project?: MakerProject; onProject?: (p: MakerProject) => void;
};

function Field({ field, ...props }: Props & { field: BriefField }) {
  const { brief, edit } = props;
  if (field.kind === "files") return props.project && props.onProject ? <FileUpload field={field} project={props.project} onProject={props.onProject} /> : null;
  if (field.kind === "text" || field.kind === "area") {
    const shared = {
      className: inputClass, maxLength: field.max, placeholder: field.placeholder, value: text(brief, field.id), "aria-describedby": field.hint ? `${field.id}-hint` : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => edit({ [field.id]: e.target.value }),
    };
    return (
      <div>
        <label className="block font-semibold">{field.label}{field.required && <span className="font-normal text-slate-600 dark:text-slate-400"> (zaroori)</span>}
          {field.kind === "area" ? <textarea rows={5} {...shared} /> : <input type={field.input || "text"} {...shared} />}
        </label>
        {field.hint && <p id={`${field.id}-hint`} className={`mt-1.5 ${hintClass}`}>{field.hint}</p>}
      </div>
    );
  }
  const many = field.kind === "many";
  const chosen = many ? list(brief, field.id) : [text(brief, field.id)];
  const toggle = (id: string) => edit({ [field.id]: many ? (chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]) : id });
  const compact = field.options.length > 4 && field.options.every((o) => !o.sketch);
  return (
    <div role={many ? "group" : "radiogroup"} aria-label={field.label || props.step.title}>
      {field.label && <h2 className="mb-2 font-semibold">{field.label}</h2>}
      <div className={`grid gap-2.5 ${compact ? "sm:grid-cols-2" : ""}`}>
        {field.options.map((o) => <Option key={o.id} option={o} many={many} on={chosen.includes(o.id)} onClick={() => toggle(o.id)} />)}
      </div>
    </div>
  );
}

export default function BriefFields(props: Props) {
  return <div className="space-y-6">{props.step.fields.map((f) => <Field key={f.id} field={f} {...props} />)}</div>;
}
