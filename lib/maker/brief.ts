/**
 * Question flow shared by every maker (website, app, ...).
 *
 * A maker describes its questions as data. The same list draws the screens,
 * cleans what the browser sends and writes the prompt, so a new question only
 * has to be added in one place.
 */

export type BriefOption = {
  id: string;
  label: string;
  detail?: string;
  /** What the AI is told when this option is chosen. Falls back to the label. */
  prompt?: string;
  /** Colour swatches for palettes. */
  colors?: string[];
  /** Name of a small drawing shown by the maker's own page. */
  sketch?: string;
};

export type FileKind = "logo" | "photo" | "sample" | "document";

type Asked = { id: string; hint?: string; prompt: string; required?: boolean };
type Choice<K> = Asked & { kind: K; label?: string; options: BriefOption[] };
type Written<K> = Asked & { kind: K; label: string; placeholder?: string; max: number; input?: "tel" | "url" | "email" };

export type BriefField =
  | Choice<"one">
  | Choice<"many">
  | Written<"text">
  | Written<"area">
  | { id: string; kind: "files"; label: string; hint?: string; accepts: FileKind };

export type BriefStep = { id: string; title: string; hint?: string; fields: BriefField[] };
export type Brief = Record<string, string | string[]>;

export const oneLine = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();

export const text = (brief: Brief, id: string) => (typeof brief[id] === "string" ? (brief[id] as string) : "");
export const list = (brief: Brief, id: string) => (Array.isArray(brief[id]) ? (brief[id] as string[]) : []);

export function cleanBrief(steps: BriefStep[], raw: unknown): Brief {
  const given = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const brief: Brief = {};
  for (const field of steps.flatMap((s) => s.fields)) {
    const value = given[field.id];
    if (field.kind === "files") continue;
    if (field.kind === "many") {
      const chosen = Array.isArray(value) ? value : [];
      brief[field.id] = field.options.filter((o) => chosen.includes(o.id)).map((o) => o.id);
    } else if (field.kind === "one") {
      brief[field.id] = field.options.some((o) => o.id === value) ? String(value) : "";
    } else {
      const words = typeof value === "string" ? value : "";
      brief[field.id] = (field.kind === "text" ? words.replace(/\s+/g, " ") : words.replace(/\r\n/g, "\n")).slice(0, field.max);
    }
  }
  return brief;
}

export const answered = (field: BriefField, brief: Brief) =>
  field.kind === "files" || (field.kind === "many" ? list(brief, field.id).length > 0 : text(brief, field.id).trim() !== "");

export type MissingAnswer = { step: string; label: string };

/** Answers without which the result would be useless. Everything else may be left to the AI. */
export function missingAnswers(steps: BriefStep[], brief: Brief): MissingAnswer[] {
  return steps.flatMap((s) =>
    s.fields.filter((f) => f.kind !== "files" && f.required && !answered(f, brief)).map((f) => ({ step: s.id, label: f.label || s.title }))
  );
}

/** "Label: answer" lines for the prompt. Unanswered questions are left out. */
export function briefLines(steps: BriefStep[], brief: Brief, skip: string[] = []): string[] {
  const lines: string[] = [];
  for (const field of steps.flatMap((s) => s.fields)) {
    if (field.kind === "files" || skip.includes(field.id) || !answered(field, brief)) continue;
    if (field.kind === "text" || field.kind === "area") {
      const words = text(brief, field.id).trim();
      lines.push(words.includes("\n") ? `- ${field.prompt}:\n${words.split("\n").map((l) => `    ${l}`).join("\n")}` : `- ${field.prompt}: ${words}`);
      continue;
    }
    const chosen = field.kind === "many" ? list(brief, field.id) : [text(brief, field.id)];
    const words = field.options.filter((o) => chosen.includes(o.id)).map((o) => (o.prompt || o.label) + (o.colors ? ` (${o.colors.join(", ")})` : ""));
    lines.push(field.kind === "many" ? `- ${field.prompt}:\n${words.map((w) => `    - ${w}`).join("\n")}` : `- ${field.prompt}: ${words[0]}`);
  }
  return lines;
}
