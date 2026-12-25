import type { Metadata } from "next";
import PromptHome from "@/components/prompts/PromptHome";

export const metadata: Metadata = { title: "Prompt Maker", description: "Turn a simple idea into a professional AI prompt." };

export default function PromptMakerPage() {
  return <PromptHome />;
}
