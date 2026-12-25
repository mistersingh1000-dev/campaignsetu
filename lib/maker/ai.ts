import Anthropic from "@anthropic-ai/sdk";
import { aiProvider, type AiProvider } from "./ai-providers";

/** Calls the customer's own ChatGPT, Claude or Gemini account and streams the answer back. */

export type AiFile = { name: string; mime: string; data: string };
export type AiRequest = { system: string; prompt: string; files: AiFile[]; /** Public YouTube link. Only Gemini can watch it. */ video?: string };

export class AiError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
    this.name = "AiError";
  }
}

const MAX_OUTPUT = 32_000;
const OPENAI = "https://api.openai.com/v1";
const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
const isText = (f: AiFile) => f.mime === "text/plain";

const CUT = "Jawaab bahut lamba ho gaya aur poora nahi aaya. Kaam thoda chhota karke dobara banayein.";
const REFUSED = "AI ne ye banane se mana kar diya. Details badal kar dobara try karein.";

function failure(provider: AiProvider, status: number, detail: string): AiError {
  const name = aiProvider(provider)!.name;
  if (status === 402 || /insufficient_quota|credit balance|billing/i.test(detail)) return new AiError(`${name} API me credit nahi hai. Uske billing page par credit dalein, phir dobara try karein.`);
  if (status === 401 || /API_KEY_INVALID|API key not valid/i.test(detail)) return new AiError(`${name} ki key sahi nahi hai. Nayi key bana kar dobara jodein.`);
  if (status === 429) return new AiError(`${name} ki limit abhi puri ho gayi. Thodi der baad try karein, ya dusra AI chunein.`);
  if (status === 403 || status === 404) return new AiError(`${name} ki is key se zaroori model nahi chal raha. Uske account me model ki permission check karein.`);
  if (status >= 500) return new AiError(`${name} abhi busy hai. Thodi der baad try karein.`);
  return new AiError(`${name} ne request nahi li. Chhoti photo ya kam files ke saath try karein.`);
}

const offline = (provider: AiProvider) => new AiError(`${aiProvider(provider)!.name} se connection toot gaya. Dobara try karein.`);

async function post(provider: AiProvider, url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal, request: typeof fetch) {
  const response = await request(url, { method: "POST", signal, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  if (!response.ok || !response.body) throw failure(provider, response.status, (await response.text().catch(() => "")).slice(0, 2000));
  return response.body;
}

/** Yields the JSON of each server-sent event. */
export async function* events(body: ReadableStream<Uint8Array>): AsyncGenerator<any> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      pending += done ? decoder.decode() + "\n" : decoder.decode(value, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop() || "";
      for (const line of lines) {
        const data = line.startsWith("data:") ? line.slice(5).trim() : "";
        if (data && data !== "[DONE]") yield JSON.parse(data);
      }
      if (done) return;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

const withTexts = ({ prompt, files }: AiRequest) =>
  [prompt, ...files.filter(isText).map((f) => `Content of the attached file "${f.name}":\n${Buffer.from(f.data, "base64").toString("utf8")}`)].join("\n\n");

async function* askClaude(key: string, ask: AiRequest, signal: AbortSignal, request: typeof fetch) {
  const client = new Anthropic({ apiKey: key, fetch: request, maxRetries: 1 });
  const stream = client.beta.messages.stream(
    {
      model: aiProvider("claude")!.model,
      max_tokens: MAX_OUTPUT,
      // The whole answer has to fit in one server request, so depth is traded for speed.
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: ask.system,
      messages: [{
        role: "user",
        content: [
          ...ask.files.filter((f) => !isText(f)).flatMap((f): Anthropic.Beta.BetaContentBlockParam[] => [
            { type: "text", text: `Attached file: ${f.name}` },
            f.mime === "application/pdf"
              ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: f.data } }
              : { type: "image", source: { type: "base64", media_type: f.mime as "image/jpeg" | "image/png" | "image/webp", data: f.data } },
          ]),
          { type: "text", text: withTexts(ask) },
        ],
      }],
    },
    { signal }
  );
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
    if (event.type === "message_delta" && event.delta.stop_reason === "max_tokens") throw new AiError(CUT);
    if (event.type === "message_delta" && event.delta.stop_reason === "refusal") throw new AiError(REFUSED);
  }
}

async function* askOpenAi(key: string, ask: AiRequest, signal: AbortSignal, request: typeof fetch) {
  const body = await post("openai", `${OPENAI}/responses`, { Authorization: `Bearer ${key}` }, {
    model: aiProvider("openai")!.model,
    stream: true,
    store: false,
    max_output_tokens: MAX_OUTPUT,
    reasoning: { effort: "low" },
    instructions: ask.system,
    input: [{
      role: "user",
      content: [
        ...ask.files.filter((f) => !isText(f)).flatMap((f) => [
          { type: "input_text", text: `Attached file: ${f.name}` },
          f.mime === "application/pdf"
            ? { type: "input_file", filename: f.name, file_data: `data:application/pdf;base64,${f.data}` }
            : { type: "input_image", detail: "auto", image_url: `data:${f.mime};base64,${f.data}` },
        ]),
        { type: "input_text", text: withTexts(ask) },
      ],
    }],
  }, signal, request);
  for await (const event of events(body)) {
    if (event.type === "response.output_text.delta") yield String(event.delta);
    if (event.type === "response.refusal.delta") throw new AiError(REFUSED);
    if (event.type === "response.incomplete") throw new AiError(event.response?.incomplete_details?.reason === "content_filter" ? REFUSED : CUT);
    if (event.type === "error" || event.type === "response.failed") {
      const error = event.response?.error || event.error || event;
      throw failure("openai", /rate_limit/.test(error.code || "") ? 429 : 500, `${error.code} ${error.message}`);
    }
  }
}

async function* askGemini(key: string, ask: AiRequest, signal: AbortSignal, request: typeof fetch) {
  const url = `${GEMINI}/models/${aiProvider("gemini")!.model}:streamGenerateContent?alt=sse`;
  const body = await post("gemini", url, { "x-goog-api-key": key }, {
    system_instruction: { parts: [{ text: ask.system }] },
    contents: [{
      role: "user",
      parts: [
        ...ask.files.filter((f) => !isText(f)).flatMap((f) => [{ text: `Attached file: ${f.name}` }, { inline_data: { mime_type: f.mime, data: f.data } }]),
        ...(ask.video ? [{ file_data: { file_uri: ask.video } }] : []),
        { text: withTexts(ask) },
      ],
    }],
    generationConfig: { maxOutputTokens: MAX_OUTPUT, thinkingConfig: { thinkingLevel: "low" } },
  }, signal, request);
  for await (const event of events(body)) {
    if (event.error) throw failure("gemini", Number(event.error.code) || 500, String(event.error.message));
    if (event.promptFeedback?.blockReason) throw new AiError(REFUSED);
    const candidate = event.candidates?.[0];
    for (const part of candidate?.content?.parts || []) if (part.text && !part.thought) yield String(part.text);
    if (candidate?.finishReason === "MAX_TOKENS") throw new AiError(CUT);
    if (candidate?.finishReason && candidate.finishReason !== "STOP") throw new AiError(REFUSED);
  }
}

const ASK = { claude: askClaude, openai: askOpenAi, gemini: askGemini };

function known(provider: AiProvider, error: unknown): Error {
  if (error instanceof AiError) return error;
  if (error instanceof Anthropic.APIConnectionError) return offline(provider);
  if (error instanceof Anthropic.APIError) return failure(provider, error.status || 500, error.message);
  return offline(provider);
}

export async function* askAi(provider: AiProvider, key: string, ask: AiRequest, signal: AbortSignal, request: typeof fetch = fetch): AsyncGenerator<string> {
  try {
    yield* ASK[provider](key, ask, signal, request);
  } catch (error) {
    if (signal.aborted) throw new AiError("AI ne bahut zyada time laga diya. Kaam thoda chhota karke dobara banayein.", 504);
    throw known(provider, error);
  }
}

/** Free check that the key works and can use the model. Costs no tokens. */
export async function checkAiKey(provider: AiProvider, key: string, request: typeof fetch = fetch) {
  const { model } = aiProvider(provider)!;
  try {
    if (provider === "claude") {
      await new Anthropic({ apiKey: key, fetch: request, maxRetries: 1 }).models.retrieve(model);
      return;
    }
    const response = provider === "openai"
      ? await request(`${OPENAI}/models/${model}`, { headers: { Authorization: `Bearer ${key}` } })
      : await request(`${GEMINI}/models/${model}`, { headers: { "x-goog-api-key": key } });
    if (!response.ok) throw failure(provider, response.status, (await response.text()).slice(0, 2000));
  } catch (error) {
    throw known(provider, error);
  }
}
