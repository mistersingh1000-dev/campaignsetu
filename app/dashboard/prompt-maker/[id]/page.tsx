import type { Metadata } from "next";
import PromptMaker from "@/components/prompts/PromptMaker";

export const metadata: Metadata = { title: "Prompt banayein" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ use?: string | string[]; fresh?: string }> };

/** id is "new" while the questions are open. */
export default async function PromptPage({ params, searchParams }: Props) {
  const { use, fresh } = await searchParams;
  return <PromptMaker id={(await params).id} use={typeof use === "string" ? use : ""} fresh={fresh === "1"} />;
}
