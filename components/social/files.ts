import type { MediaInfo } from "@/lib/social-post";

export type Picked = { file: File; info: MediaInfo; preview: string };

const FEED = { tallest: 4 / 5, widest: 1.91 };

function decode(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`${file.name}: photo nahi khuli. JPG ya PNG chunein.`)); };
    image.src = url;
  });
}

/** Instagram only takes JPEG. Feed photos also get white space when they are too tall or too wide, so nothing is cut. */
export async function pickImage(file: File, use: "feed" | "full"): Promise<Picked> {
  const source = await decode(file);
  const { naturalWidth: w, naturalHeight: h } = source;
  const ratio = w / h;
  const frame = use === "feed" ? Math.min(FEED.widest, Math.max(FEED.tallest, ratio)) : ratio;
  const frameW = ratio < frame ? h * frame : w;
  const frameH = ratio > frame ? w / frame : h;
  const scale = Math.min(1, (use === "feed" ? 1440 : 1920) / Math.max(frameW, frameH));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(frameW * scale));
  canvas.height = Math.max(1, Math.round(frameH * scale));
  const draw = canvas.getContext("2d");
  if (!draw) throw new Error("Photo taiyar nahi hui. Dobara try karein.");
  draw.fillStyle = "#fff";
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.drawImage(source, (canvas.width - w * scale) / 2, (canvas.height - h * scale) / 2, w * scale, h * scale);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
  if (!blob) throw new Error("Photo taiyar nahi hui. Dobara try karein.");
  const ready = new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  return { file: ready, info: { type: "image", size: ready.size }, preview: URL.createObjectURL(ready) };
}

export async function pickVideo(file: File): Promise<Picked> {
  if (!/\.(mp4|mov|m4v)$/i.test(file.name) && !["video/mp4", "video/quicktime"].includes(file.type)) throw new Error(`${file.name}: MP4 ya MOV video chunein.`);
  const preview = URL.createObjectURL(file);
  const size = await new Promise<{ seconds: number; width: number; height: number }>((resolve) => {
    const video = document.createElement("video");
    const done = () => resolve({ seconds: Number.isFinite(video.duration) ? video.duration : 0, width: video.videoWidth, height: video.videoHeight });
    // A phone video this browser cannot play may still be fine for Meta, so it is not refused here.
    const timer = setTimeout(done, 8000);
    video.onloadedmetadata = video.onerror = () => { clearTimeout(timer); done(); };
    video.preload = "metadata";
    video.muted = true;
    video.src = preview;
  });
  return { file, info: { type: "video", size: file.size, ...size }, preview };
}

export const isVideo = (file: File) => file.type.startsWith("video/") || /\.(mp4|mov|m4v)$/i.test(file.name);
