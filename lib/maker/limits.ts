import type { FileKind } from "./brief";

/** Upload limits shared by the browser and the server. */

export const MAX_FILES = 12;
export const MAX_PROMPT = 40_000;
/** The hosting accepts requests up to 4.5 MB. */
const MAX_CHARS: Record<FileKind, number> = { logo: 900_000, photo: 900_000, sample: 900_000, document: 4_000_000 };
export const maxChars = (kind: FileKind) => MAX_CHARS[kind];

// First bytes of each file type, in base64, so a renamed file is refused.
const STARTS: Record<string, string> = { "image/jpeg": "/9j/", "image/png": "iVBORw0KGgo", "application/pdf": "JVBERi" };

export function fileProblem(kind: FileKind, mime: string, base64: string): string | null {
  if (!Object.hasOwn(MAX_CHARS, kind)) return "File ka type nahi mila.";
  const allowed = kind === "document" ? ["application/pdf", "text/plain"] : ["image/jpeg", "image/png"];
  if (!allowed.includes(mime)) return kind === "document" ? "Sirf PDF ya text file lagayein." : "Sirf JPG ya PNG photo lagayein.";
  if (!base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return "Ye file nahi khuli. Dusri file chunein.";
  if (STARTS[mime] && !base64.startsWith(STARTS[mime])) return "Ye file nahi khuli. Dusri file chunein.";
  if (base64.length > MAX_CHARS[kind]) return kind === "document" ? "File 3 MB se chhoti honi chahiye." : "Photo bahut badi hai. Chhoti photo chunein.";
  return null;
}
