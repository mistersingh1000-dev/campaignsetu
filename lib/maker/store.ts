import type { Firestore } from "firebase-admin/firestore";
import { decryptCredential, encryptCredential } from "../credential-crypto";
import { askAi, checkAiKey, AiError, type AiFile } from "./ai";
import { AI_PROVIDERS, aiProvider, type AiProvider } from "./ai-providers";
import { cleanBrief, missingAnswers, oneLine, type Brief, type FileKind } from "./brief";
import { CodeError, mergeCode, parseCode, type CodeFile } from "./code";
import { isMakerKind, makerKind, type MakerFile, type MakerKindId } from "./kinds";
import { fileProblem, MAX_FILES, MAX_PROMPT } from "./limits";

/** Saved maker projects of one workspace. userId is the account email, as in the CRM. */

export class MakerError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
    this.name = "MakerError";
  }
}

export type MakerStatus = "draft" | "building" | "ready";

export type MakerProject = {
  id: string;
  userId: string;
  kind: MakerKindId;
  name: string;
  brief: Brief;
  files: MakerFile[];
  /** The customer's own version of the prompt. Empty = made from the answers. */
  prompt: string;
  status: MakerStatus;
  canUndo: boolean;
  /** Progress of the publishing guide, owned by each maker's page. */
  live: Record<string, string | string[]>;
  lastError: string | null;
  lockedAtMs: number;
  builtAt: string | null;
  createdAt: string;
  updatedAt: string;
};

// A Firestore document holds 1 MiB, so big values are split or capped below that.
const PART_CHARS = 900_000;
const MAX_CODE_BYTES = 450_000;
const LOCK_MS = 6 * 60 * 1000;

const projects = (db: Firestore) => db.collection("maker_projects");
const codes = (db: Firestore) => db.collection("maker_code");
const parts = (db: Firestore) => db.collection("maker_file_parts");
const keys = (db: Firestore) => db.collection("ai_connections");
const keyId = (userId: string, provider: AiProvider) => `${userId}_${provider}`;

/* AI accounts */

export async function saveAiKey(db: Firestore, userId: string, provider: unknown, value: unknown, request: typeof fetch = fetch) {
  const ai = aiProvider(provider);
  if (!ai) throw new MakerError("AI chunein.");
  const key = String(value || "").trim();
  if (!/^[\x21-\x7e]{20,400}$/.test(key)) throw new MakerError("API key poori paste karein.");
  await checkAiKey(ai.id, key, request);
  await keys(db).doc(keyId(userId, ai.id)).set({ userId, provider: ai.id, key: encryptCredential(key), ending: key.slice(-4), connectedAt: new Date().toISOString() });
}

export async function removeAiKey(db: Firestore, userId: string, provider: unknown) {
  const ai = aiProvider(provider);
  if (ai) await keys(db).doc(keyId(userId, ai.id)).delete();
}

export async function listAiKeys(db: Firestore, userId: string): Promise<{ provider: AiProvider; ending: string }[]> {
  const found = await Promise.all(AI_PROVIDERS.map((p) => keys(db).doc(keyId(userId, p.id)).get()));
  return found.flatMap((d) => { const data = d.data(); return data ? [{ provider: data.provider as AiProvider, ending: String(data.ending) }] : []; });
}

/** The key of the asked provider, or of the first one the customer has connected. For other features that use the same AI account. */
export async function getAiKey(db: Firestore, userId: string, provider?: AiProvider): Promise<{ provider: AiProvider; apiKey: string } | null> {
  const id = provider || (await listAiKeys(db, userId))[0]?.provider;
  const apiKey = id ? decryptCredential((await keys(db).doc(keyId(userId, id)).get()).data()?.key) : null;
  return id && apiKey ? { provider: id, apiKey } : null;
}

/* Projects */

export async function createProject(db: Firestore, userId: string, kind: unknown): Promise<MakerProject> {
  if (!isMakerKind(kind)) throw new MakerError("Ye maker nahi mila.", 404);
  const now = new Date().toISOString();
  const ref = projects(db).doc();
  const project: MakerProject = {
    id: ref.id, userId, kind, name: makerKind(kind).untitled, brief: cleanBrief(makerKind(kind).steps, {}), files: [], prompt: "",
    status: "draft", canUndo: false, live: {}, lastError: null, lockedAtMs: 0, builtAt: null, createdAt: now, updatedAt: now,
  };
  await ref.set(project);
  return project;
}

export async function getProject(db: Firestore, userId: string, id: string): Promise<MakerProject> {
  const project = /^[A-Za-z0-9]{1,40}$/.test(id) ? ((await projects(db).doc(id).get()).data() as MakerProject | undefined) : undefined;
  if (!project || project.userId !== userId) throw new MakerError("Ye project nahi mila.", 404);
  // A build that was cut off by the server must not look busy forever.
  if (project.status === "building" && Date.now() - project.lockedAtMs > LOCK_MS) {
    return { ...project, status: project.builtAt ? "ready" : "draft", lastError: project.lastError || "Pichli baar kaam beech me ruk gaya. Dobara banayein." };
  }
  return project;
}

export async function listProjects(db: Firestore, userId: string, kind: unknown): Promise<MakerProject[]> {
  const found = await projects(db).where("userId", "==", userId).where("kind", "==", String(kind)).get();
  return found.docs.map((d) => d.data() as MakerProject).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function cleanLive(raw: unknown): MakerProject["live"] {
  const live: MakerProject["live"] = {};
  if (!raw || typeof raw !== "object") return live;
  for (const [key, value] of Object.entries(raw).slice(0, 20)) {
    if (!/^[a-z_]{1,30}$/.test(key)) continue;
    live[key] = Array.isArray(value) ? value.slice(0, 40).map((v) => String(v).slice(0, 60)) : String(value ?? "").slice(0, 300);
  }
  return live;
}

export async function updateProject(db: Firestore, userId: string, id: string, body: any): Promise<MakerProject> {
  const project = await getProject(db, userId, id);
  const kind = makerKind(project.kind);
  const change: Partial<MakerProject> = { updatedAt: new Date().toISOString() };
  if (body?.brief) {
    change.brief = cleanBrief(kind.steps, body.brief);
    change.name = oneLine(kind.title(change.brief)).slice(0, 80) || kind.untitled;
  }
  if (typeof body?.prompt === "string") change.prompt = body.prompt.slice(0, MAX_PROMPT);
  if (body?.live) change.live = cleanLive(body.live);
  await projects(db).doc(id).update(change);
  return { ...project, ...change };
}

export async function deleteProject(db: Firestore, userId: string, id: string) {
  const project = await getProject(db, userId, id);
  if (project.status === "building") throw new MakerError("Abhi ban raha hai. Pura hone ke baad delete karein.", 409);
  await Promise.all([...project.files.flatMap((f) => partIds(f)).map((part) => parts(db).doc(part).delete()), codes(db).doc(id).delete()]);
  await projects(db).doc(id).delete();
}

/* Uploaded files */

const partIds = (file: Pick<MakerFile, "id" | "parts">) => Array.from({ length: file.parts }, (_, i) => `${file.id}_${i}`);
const EXTENSION: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf", "text/plain": "txt" };

export async function addFile(db: Firestore, userId: string, id: string, body: any): Promise<MakerProject> {
  await getProject(db, userId, id);
  const data = String(body?.data || "").replace(/^data:[^,]*,/, "");
  const mime = String(body?.mime || "");
  const kind = String(body?.kind || "") as FileKind;
  const problem = fileProblem(kind, mime, data);
  if (problem) throw new MakerError(problem);
  const file: MakerFile = {
    id: parts(db).doc().id, kind, mime, name: oneLine(body?.name).slice(0, 100) || "file", path: "",
    size: Math.floor((data.length * 3) / 4), parts: Math.ceil(data.length / PART_CHARS), note: "",
  };
  await Promise.all(partIds(file).map((part, i) => parts(db).doc(part).set({ userId, projectId: id, data: data.slice(i * PART_CHARS, (i + 1) * PART_CHARS) })));
  const refused = (message: string) => Promise.all(partIds(file).map((part) => parts(db).doc(part).delete())).then(() => { throw new MakerError(message); });
  const saved = await db.runTransaction(async (tx) => {
    const ref = projects(db).doc(id);
    const project = (await tx.get(ref)).data() as MakerProject;
    if (project.files.length >= MAX_FILES || (kind === "logo" && project.files.some((f) => f.kind === "logo"))) return null;
    // Numbers are never reused, so a deleted photo cannot come back under another picture's name.
    const used = project.files.filter((f) => f.kind === kind).map((f) => Number(f.path.match(/-(\d+)\./)?.[1] || 0));
    file.path = `images/${kind}-${Math.max(0, ...used) + 1}.${EXTENSION[mime]}`;
    const files = [...project.files, file];
    tx.update(ref, { files, updatedAt: new Date().toISOString() });
    return { ...project, files };
  });
  return saved || refused(kind === "logo" ? "Logo pehle se laga hai. Pehle use hatayein." : `${MAX_FILES} se zyada files nahi lag sakti.`);
}

export async function changeFile(db: Firestore, userId: string, id: string, fileId: string, note: string | null): Promise<MakerProject> {
  await getProject(db, userId, id);
  let gone: MakerFile | undefined;
  const saved = await db.runTransaction(async (tx) => {
    const ref = projects(db).doc(id);
    const project = (await tx.get(ref)).data() as MakerProject;
    gone = note === null ? project.files.find((f) => f.id === fileId) : undefined;
    const files = note === null ? project.files.filter((f) => f.id !== fileId) : project.files.map((f) => (f.id === fileId ? { ...f, note: oneLine(note).slice(0, 150) } : f));
    tx.update(ref, { files, updatedAt: new Date().toISOString() });
    return { ...project, files };
  });
  if (gone) await Promise.all(partIds(gone).map((part) => parts(db).doc(part).delete()));
  return saved;
}

export async function readFile(db: Firestore, userId: string, id: string, fileId: string): Promise<AiFile> {
  const file = (await getProject(db, userId, id)).files.find((f) => f.id === fileId);
  if (!file) throw new MakerError("File nahi mili.", 404);
  const found = await Promise.all(partIds(file).map((part) => parts(db).doc(part).get()));
  return { name: file.kind === "logo" || file.kind === "photo" ? file.path : file.name, mime: file.mime, data: found.map((d) => String(d.data()?.data || "")).join("") };
}

/* Code */

export async function readCode(db: Firestore, userId: string, id: string): Promise<CodeFile[]> {
  const code = (await codes(db).doc(id).get()).data();
  return code?.userId === userId ? JSON.parse(code.files) : [];
}

async function writeNewCode(db: Firestore, userId: string, id: string, files: CodeFile[]): Promise<MakerProject> {
  const json = JSON.stringify(files);
  if (Buffer.byteLength(json) > MAX_CODE_BYTES) throw new MakerError("Code bahut bada ho gaya. Pages ya features kam karein.");
  return db.runTransaction(async (tx) => {
    const ref = projects(db).doc(id);
    const code = codes(db).doc(id);
    const project = (await tx.get(ref)).data() as MakerProject;
    const before = (await tx.get(code)).data();
    const now = new Date().toISOString();
    const change = { status: "ready" as const, canUndo: Boolean(before), builtAt: now, updatedAt: now, lockedAtMs: 0, lastError: null };
    tx.set(code, { userId, files: json, previous: before?.files || null });
    tx.update(ref, change);
    return { ...project, ...change };
  });
}

/** Code the customer got from their own ChatGPT, Claude or Gemini chat. */
export async function importCode(db: Firestore, userId: string, id: string, answer: unknown): Promise<MakerProject> {
  const project = await getProject(db, userId, id);
  if (project.status === "building") throw new MakerError("Abhi ban raha hai. Thoda rukein.", 409);
  const kind = makerKind(project.kind);
  const files = parseCode(String(answer || "").slice(0, 1_000_000), kind.allowed);
  const ok = kind.accept(files);
  if (ok !== true) throw new CodeError(ok);
  return writeNewCode(db, userId, id, files);
}

/** Puts the previous version back. Doing it twice returns to the newer one. */
export async function undoCode(db: Firestore, userId: string, id: string): Promise<MakerProject> {
  const project = await getProject(db, userId, id);
  if (project.status === "building") throw new MakerError("Abhi ban raha hai. Thoda rukein.", 409);
  await db.runTransaction(async (tx) => {
    const code = codes(db).doc(id);
    const data = (await tx.get(code)).data();
    if (!data?.previous) throw new MakerError("Pichla version nahi hai.");
    tx.update(code, { files: data.previous, previous: data.files });
  });
  return project;
}

export type BuildRequest = { provider: unknown; change?: string };

/**
 * Checks everything and locks the project, then returns the work itself.
 * onText gets the answer as it arrives. The work saves its own result, so it
 * finishes even when the customer closes the page.
 */
export async function startBuild(db: Firestore, userId: string, id: string, { provider, change }: BuildRequest, request: typeof fetch = fetch) {
  const project = await getProject(db, userId, id);
  const kind = makerKind(project.kind);
  const ai = aiProvider(provider);
  const key = ai ? (await getAiKey(db, userId, ai.id))?.apiKey : null;
  if (!ai || !key) throw new MakerError("Pehle apna AI account jodein.", 409);
  const wanted = String(change || "").trim().slice(0, 3000);
  const current = wanted ? await readCode(db, userId, id) : [];
  if (wanted && current.length === 0) throw new MakerError("Pehle website banayein, phir badlaav karein.", 409);
  const missing = missingAnswers(kind.steps, project.brief);
  if (!wanted && missing.length) throw new MakerError(`Abhi baaki hai: ${missing.map((m) => m.label).join(", ")}`);

  const ref = projects(db).doc(id);
  const now = Date.now();
  // Only one build at a time, so a double tap never spends the customer's credit twice.
  await db.runTransaction(async (tx) => {
    const latest = (await tx.get(ref)).data() as MakerProject;
    if (latest.status === "building" && now - latest.lockedAtMs <= LOCK_MS) throw new MakerError("Pehle se ban raha hai. Thoda rukein.", 409);
    tx.update(ref, { status: "building", lockedAtMs: now, lastError: null });
  });

  return async (signal: AbortSignal, onText: (chunk: string) => void): Promise<MakerProject> => {
    try {
      // For a small change the pictures and samples are already in the design.
      const files = wanted ? [] : await Promise.all(project.files.map((f) => readFile(db, userId, id, f.id)));
      const prompt = wanted ? kind.changePrompt(current, wanted, project.files) : project.prompt || kind.prompt(project.brief, project.files);
      let answer = "";
      for await (const chunk of askAi(ai.id, key, { system: kind.system, prompt, files }, signal, request)) {
        answer += chunk;
        onText(chunk);
      }
      const made = parseCode(answer, kind.allowed);
      const code = wanted ? mergeCode(current, made) : made;
      const ok = kind.accept(code);
      if (ok !== true) throw new CodeError(ok);
      return await writeNewCode(db, userId, id, code);
    } catch (error) {
      const known = error instanceof AiError || error instanceof CodeError || error instanceof MakerError;
      await ref.update({ status: project.builtAt ? "ready" : "draft", lockedAtMs: 0, lastError: known ? (error as Error).message : "Kaam pura nahi hua. Dobara try karein." });
      throw error;
    }
  };
}
