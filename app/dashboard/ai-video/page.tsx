import type { Metadata } from "next";
import VideoHome from "@/components/video/VideoHome";

export const metadata: Metadata = { title: "AI Video", description: "Get a video prompt and the right AI video tool with its price." };

export default function AiVideoPage() {
  return <VideoHome />;
}
