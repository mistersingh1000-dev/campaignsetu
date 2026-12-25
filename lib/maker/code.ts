/** Reads the files out of an AI answer. The same format works through the API and pasted from a chat. */

export type CodeFile = { path: string; content: string };

export class CodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CodeError";
  }
}

/** Told to the AI at the end of every maker prompt. */
export const FILE_FORMAT = `Return the complete code in exactly this format, with nothing before or after it. In a chat, put the whole answer in one single code block.

===FILE: name-of-file===
(full content of the file)
===FILE: name-of-next-file===
(full content of the file)
===END===

Never shorten a file with comments such as "rest of the code here". Finish with ===END===.`;

const MARK = /^[ \t]*===FILE:[ \t]*(.+?)[ \t]*===[ \t]*$/gm;
const END = /^[ \t]*===END===[ \t]*$/m;

const unfence = (code: string) => code.replace(/^\s*```[a-zA-Z]*[ \t]*\n/, "").replace(/\n```\s*$/, "").trim() + "\n";

export function parseCode(answer: string, allowed: RegExp): CodeFile[] {
  const source = answer.replace(/\r\n/g, "\n");
  const marks = [...source.matchAll(MARK)];
  if (marks.length === 0) {
    // A chat sometimes answers with one plain web page.
    const page = source.match(/<!doctype html[\s\S]*<\/html>/i);
    if (page && allowed.test("index.html")) return [{ path: "index.html", content: page[0] + "\n" }];
    throw new CodeError("Isme website ka code nahi mila. AI ka poora jawab copy karke paste karein.");
  }
  const end = source.match(END);
  if (!end) throw new CodeError("Code beech me ruk gaya, poora nahi aaya. Dobara banayein.");
  const files = new Map<string, string>();
  marks.forEach((mark, i) => {
    const path = mark[1].replace(/^\.?\//, "").replace(/^`|`$/g, "");
    if (!allowed.test(path) || path.includes("..")) return;
    const stop = marks[i + 1]?.index ?? end.index!;
    files.set(path, unfence(source.slice(mark.index! + mark[0].length, stop)));
  });
  if (files.size === 0) throw new CodeError("Isme kaam ka code nahi mila. Dobara banayein.");
  return [...files].map(([path, content]) => ({ path, content }));
}

export function mergeCode(current: CodeFile[], changed: CodeFile[]): CodeFile[] {
  const files = new Map(current.map((f) => [f.path, f.content]));
  for (const f of changed) files.set(f.path, f.content);
  return [...files].map(([path, content]) => ({ path, content }));
}

export const writeCode = (files: CodeFile[]) => files.map((f) => `===FILE: ${f.path}===\n${f.content.trimEnd()}\n`).join("") + "===END===";
