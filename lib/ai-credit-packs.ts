/** AI credit packs sold on the site. 1 credit = 1 AI chatbot reply. Prices are set by the owner. */
export type AiCreditPack = { id: string; name: string; credits: number; price: number; per: string; features: string[]; cta: string };

export const AI_CREDIT_PACKS: AiCreditPack[] = [
  { id: "ai_credits_500", name: "AI Credits · 500", credits: 500, price: 299, per: "one-time", features: ["500 AI chatbot replies", "WhatsApp, Messenger, Instagram", "Never expires"], cta: "Buy credits" },
  { id: "ai_credits_2000", name: "AI Credits · 2,000", credits: 2000, price: 999, per: "one-time", features: ["2,000 AI chatbot replies", "WhatsApp, Messenger, Instagram", "Never expires"], cta: "Buy credits" },
  { id: "ai_credits_5000", name: "AI Credits · 5,000", credits: 5000, price: 1999, per: "one-time", features: ["5,000 AI chatbot replies", "WhatsApp, Messenger, Instagram", "Never expires"], cta: "Buy credits" },
];

export const creditPack = (id: string) => AI_CREDIT_PACKS.find((p) => p.id === id);

/**
 * Server only. Credits are sold only when the owner has confirmed prices
 * (AI_CREDITS_SALE_ENABLED=true) and the platform AI key is configured, so
 * nobody can pay for credits that cannot be used yet.
 */
export function creditSalesOpen(): boolean {
  const provider = process.env.AI_PLATFORM_PROVIDER;
  return process.env.AI_CREDITS_SALE_ENABLED === "true" && Boolean(process.env.AI_PLATFORM_API_KEY) && ["gemini", "openai", "claude"].includes(String(provider));
}
