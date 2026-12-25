import type { Metadata } from "next";
import PromptMaker from "@/components/prompts/PromptMaker";
import { promptUse } from "@/lib/maker/prompt-brief";

export const metadata: Metadata = { title: "Prompt banayein" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ use?: string | string[]; fresh?: string }> };

/** id is "new" while the questions are open. */
export default async function PromptPage({ params, searchParams }: Props) {
  const { use, fresh } = await searchParams;
  const known = promptUse(use);
  return <PromptMaker id={(await params).id} first={known ? { use: known.id } : {}} fresh={fresh === "1"} />;
}
