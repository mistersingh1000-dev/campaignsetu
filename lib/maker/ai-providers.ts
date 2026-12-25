/** What the customer sees about each AI. Kept apart from the server code that calls them. */

export type AiProvider = "gemini" | "openai" | "claude";

export const AI_PROVIDERS: { id: AiProvider; name: string; model: string; cost: string; keyUrl: string; keyHint: string; keySteps: string[]; chatUrl: string }[] = [
  {
    id: "gemini", name: "Gemini", model: "gemini-3.8-flash",
    cost: "Google ka free plan hai, roz ki limit ke saath. Shuru karne ke liye sabse aasaan. Free plan me Google aapka data apne AI ko sudharne me use kar sakta hai.",
    keyUrl: "https://aistudio.google.com/apikey", keyHint: "AIza… ya AQ.…",
    keySteps: ["Neeche wala link kholein aur apne Google account se login karein.", "Create API key dabayein.", "Key copy karke yahan paste karein."],
    chatUrl: "https://gemini.google.com/app",
  },
  {
    id: "openai", name: "ChatGPT", model: "gpt-6.2-sol",
    cost: "OpenAI API me paisa pehle dalna hota hai. ChatGPT Plus ka plan isme nahi chalta.",
    keyUrl: "https://platform.openai.com/api-keys", keyHint: "sk-…",
    keySteps: ["Neeche wala link kholein aur login karein.", "Billing me thoda credit dalein.", "Create new secret key dabayein, key copy karke yahan paste karein."],
    chatUrl: "https://chatgpt.com/",
  },
  {
    id: "claude", name: "Claude", model: "claude-opus-5-6",
    cost: "Claude API me paisa pehle dalna hota hai. Claude Pro ka plan isme nahi chalta.",
    keyUrl: "https://platform.claude.com/settings/keys", keyHint: "sk-ant-…",
    keySteps: ["Neeche wala link kholein aur login karein.", "Billing me thoda credit dalein.", "Create key dabayein, key copy karke yahan paste karein."],
    chatUrl: "https://claude.ai/new",
  },
];

export const aiProvider = (id: unknown) => AI_PROVIDERS.find((p) => p.id === id);
