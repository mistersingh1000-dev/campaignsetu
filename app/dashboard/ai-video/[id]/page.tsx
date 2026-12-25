import type { Metadata } from "next";
import PromptMaker from "@/components/prompts/PromptMaker";
import { videoKind } from "@/lib/maker/video-brief";

export const metadata: Metadata = { title: "AI Video banayein" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string | string[]; ref?: string; fresh?: string }> };

/** id is "new" while the questions are open. ref=1 starts with the reference video. */
export default async function AiVideoProjectPage({ params, searchParams }: Props) {
  const { kind, ref, fresh } = await searchParams;
  const chosen = videoKind(kind);
  return <PromptMaker video id={(await params).id} first={{ use: "video", ...(chosen && { video_kind: chosen.id }) }} reference={ref === "1"} fresh={fresh === "1"} />;
}
