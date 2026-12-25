/** Turns one pile of files and text into separate videos with their own title, cover and captions. */

export type BulkText = { file: string; title: string; description: string; hashtags: string };

const stem = (name: string) => name.replace(/\.[a-z0-9]+$/i, "").replace(/\.[a-z]{2}([-_][a-z]{2})?$/i, "").trim().toLowerCase();
const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** 2.mp4 comes before 10.mp4. */
export const sortByName = <T extends { name: string }>(files: T[]) => [...files].sort((a, b) => natural.compare(a.name, b.name));

/**
 * Pairs each video with a cover or SRT. Same file name wins. If no name matches
 * at all, files are paired in order, but only when there is one for each video.
 */
export function matchFiles<T extends { name: string }>(videos: { name: string }[], extras: T[]): (T | null)[] {
  const byName = new Map(extras.map((f) => [stem(f.name), f]));
  const matched = videos.map((v) => byName.get(stem(v.name)) || null);
  if (matched.some(Boolean) || extras.length !== videos.length) return matched;
  return sortByName(extras);
}

export function splitLines(text: string): string[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim());
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return lines;
}

/** Reads CSV (from Excel or Google Sheets), including quoted cells with commas and new lines. */
export function parseCsv(source: string): string[][] {
  const text = source.replace(/^\uFEFF/, "");
  const firstLine = text.split(/\r?\n/, 1)[0];
  const separator = firstLine.includes("\t") ? "\t" : !firstLine.includes(",") && firstLine.includes(";") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === separator) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((v) => v.trim())).filter((r) => r.some(Boolean));
}

const COLUMN: Record<keyof BulkText, RegExp> = {
  file: /^(file|filename|file name|video)$/i,
  title: /^title$/i,
  description: /^(description|caption|details)$/i,
  hashtags: /^(hashtags?|tags?)$/i,
};
export const CSV_SAMPLE = 'file,title,description,hashtags\r\n1.mp4,Pehla video,"Is video ke baare me likhein","#ludhiana #offer"\r\n2.mp4,Dusra video,"Yahan description","#sale #shop"\r\n';

export function readBulkCsv(source: string): BulkText[] {
  const [head, ...rows] = parseCsv(source);
  const at = (key: keyof BulkText) => (head || []).findIndex((h) => COLUMN[key].test(h));
  const index = { file: at("file"), title: at("title"), description: at("description"), hashtags: at("hashtags") };
  if (index.title < 0 && index.description < 0) throw new Error("File ki pehli line me ye naam hone chahiye: file, title, description, hashtags.");
  const get = (row: string[], i: number) => (i < 0 ? "" : row[i] || "");
  return rows.map((row) => ({ file: get(row, index.file), title: get(row, index.title), description: get(row, index.description), hashtags: get(row, index.hashtags) }));
}

/** Rows with a file name go to that video. Rows without one follow the order of the videos. */
export function matchTexts(videos: { name: string }[], texts: BulkText[]): (BulkText | null)[] {
  if (!texts.some((t) => t.file)) return videos.map((_, i) => texts[i] || null);
  const byName = new Map(texts.filter((t) => t.file).map((t) => [stem(t.file), t]));
  return videos.map((v) => byName.get(stem(v.name)) || null);
}

/** Local times such as 11:00 and 18:00, starting on the first day, one video per slot. */
export function planTimes(count: number, startDate: string, times: string[], now: number): number[] {
  const slots = [...new Set(times)].filter((t) => /^\d{2}:\d{2}$/.test(t)).sort();
  if (!slots.length || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return [];
  const [y, m, d] = startDate.split("-").map(Number);
  const out: number[] = [];
  for (let day = 0; out.length < count && day < 400; day++) {
    for (const slot of slots) {
      const [h, min] = slot.split(":").map(Number);
      const at = new Date(y, m - 1, d + day, h, min).getTime();
      if (at > now + 10 * 60_000 && out.length < count) out.push(at);
    }
  }
  return out;
}
