import type { Brief, BriefStep, FileKind } from "./brief";
import type { CodeFile } from "./code";
import { websiteKind } from "@/lib/website/website";

/** A file the customer uploaded. path is where the finished code finds it. */
export type MakerFile = { id: string; kind: FileKind; name: string; path: string; mime: string; size: number; parts: number; note: string };

/** What one maker has to bring. Saving, uploads, AI and undo are shared. */
export type MakerKind = {
  steps: BriefStep[];
  untitled: string;
  title: (brief: Brief) => string;
  /** File names the AI may write. */
  allowed: RegExp;
  system: string;
  prompt: (brief: Brief, files: MakerFile[]) => string;
  changePrompt: (code: CodeFile[], change: string, files: MakerFile[]) => string;
  /** true, or the reason why the finished code can't be used. */
  accept: (files: CodeFile[]) => true | string;
};

export const makerKinds = { website: websiteKind } satisfies Record<string, MakerKind>;
export type MakerKindId = keyof typeof makerKinds;
export const isMakerKind = (id: unknown): id is MakerKindId => typeof id === "string" && Object.hasOwn(makerKinds, id);
export const makerKind = (id: MakerKindId): MakerKind => makerKinds[id];
