import type { Firestore } from "firebase-admin/firestore";
import { getAiKey } from "../ai-keys";
import { askAi, AiError } from "./ai";
import { aiProvider, type AiProvider } from "./ai-providers";
import type { Brief } from "./brief";
import { changeRequest, cleanAnswer, cleanPromptBrief, makePrompt, polishRequest, promptMissing, promptName, PROMPT_SYSTEM } from "./prompt-brief";
import { MakerError } from "./store";

/** Saved prompts of one workspace. userId is the account email, as in the CRM. */

export const MAX_SAVED = 200;
export const MAX_RESULT = 20_000;

type Version = { result: string; /** AI that wrote it, or null when it comes from the answers alone. */ ai: AiProvider | null };

export type SavedPrompt = Version & {
  id: string;
  userId: string;
  name: string;
  brief: Brief;
  previous: Version | null;
  createdAt: string;
  updatedAt: string;
};

const prompts = (db: Firestore) => db.collection("maker_prompts");

export async function listPrompts(db: Firestore, userId: string): Promise<SavedPrompt[]> {
  const found = await prompts(db).where("userId", "==", userId).get();
  return found.docs.map((d) => d.data() as SavedPrompt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getPrompt(db: Firestore, userId: string, id: string): Promise<SavedPrompt> {
  const prompt = /^[A-Za-z0-9]{1,40}$/.test(id) ? ((await prompts(db).doc(id).get()).data() as SavedPrompt | undefined) : undefined;
  if (!prompt || prompt.userId !== userId) throw new MakerError("Ye prompt nahi mila.", 404);
  return prompt;
}

function readBrief(raw: unknown): Pick<SavedPrompt, "brief" | "name" | "result" | "ai"> {
  const brief = cleanPromptBrief(raw);
  const missing = promptMissing(brief);
  if (missing.length) throw new MakerError(`Abhi baaki hai: ${missing.map((m) => m.label).join(", ")}`);
  return { brief, name: promptName(brief), result: makePrompt(brief), ai: null };
}

export async function createPrompt(db: Firestore, userId: string, raw: unknown): Promise<SavedPrompt> {
  const made = readBrief(raw);
  if ((await listPrompts(db, userId)).length >= MAX_SAVED) throw new MakerError(`${MAX_SAVED} prompt save ho chuke hain. Purane delete karein.`, 409);
  const now = new Date().toISOString();
  const ref = prompts(db).doc();
  const prompt: SavedPrompt = { id: ref.id, userId, ...made, previous: null, createdAt: now, updatedAt: now };
  await ref.set(prompt);
  return prompt;
}

/** New answers, the customer's own edit, or a step back to the version before. */
export async function updatePrompt(db: Firestore, userId: string, id: string, body: any): Promise<SavedPrompt> {
  const now = await getPrompt(db, userId, id);
  const current: Version = { result: now.result, ai: now.ai };
  let change: Partial<SavedPrompt>;
  if (body?.undo === true) {
    if (!now.previous) throw new MakerError("Pichla version nahi hai.");
    change = { ...now.previous, previous: current };
  } else if (body?.brief !== undefined) {
    change = { ...readBrief(body.brief), previous: current };
  } else {
    const result = typeof body?.result === "string" ? body.result.trim().slice(0, MAX_RESULT) : "";
    if (!result) throw new MakerError("Prompt khaali hai.");
    change = { result, previous: current };
  }
  change.updatedAt = new Date().toISOString();
  await prompts(db).doc(id).update(change);
  return { ...now, ...change };
}

export async function deletePrompt(db: Firestore, userId: string, id: string) {
  await getPrompt(db, userId, id);
  await prompts(db).doc(id).delete();
}

/** Lets the customer's own AI write the prompt, or change the current one. The old version stays when it fails. */
export async function polishPrompt(db: Firestore, userId: string, id: string, input: { provider?: unknown; change?: unknown }, signal: AbortSignal, request: typeof fetch = fetch): Promise<SavedPrompt> {
  const prompt = await getPrompt(db, userId, id);
  const ai = aiProvider(input.provider);
  const key = ai ? (await getAiKey(db, userId, ai.id))?.apiKey : null;
  if (!ai || !key) throw new MakerError("Pehle apna AI account jodein.", 409);
  const wanted = String(input.change || "").trim().slice(0, 1000);
  let answer = "";
  const ask = { system: PROMPT_SYSTEM, prompt: wanted ? changeRequest(prompt.brief, prompt.result, wanted) : polishRequest(prompt.brief), files: [] };
  for await (const chunk of askAi(ai.id, key, ask, signal, request)) answer += chunk;
  const result = cleanAnswer(answer);
  if (!result) throw new AiError("AI ne khaali jawaab diya. Dobara try karein.");
  if (result.length > MAX_RESULT) throw new AiError("Prompt bahut lamba ban gaya. Dobara try karein.");
  const change = { result, ai: ai.id, previous: { result: prompt.result, ai: prompt.ai }, updatedAt: new Date().toISOString() };
  await prompts(db).doc(id).update(change);
  return { ...prompt, ...change };
}
