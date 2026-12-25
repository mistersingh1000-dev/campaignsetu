import { MAX_IMAGE_CHARS } from "@/lib/ad-limits";

const LONGEST = 1440;
// Facebook and Instagram feeds show photos between 4:5 (tall) and 1.91:1 (wide).
const TALLEST = 4 / 5;
const WIDEST = 1.91;

function decode(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Ye photo nahi khuli. JPG ya PNG photo chunein.")); };
    image.src = url;
  });
}

/** Shrinks a phone photo and adds white space, never cropping, when its shape does not fit the feed. */
export async function prepareImage(file: File): Promise<{ image: string; width: number; height: number }> {
  const source = await decode(file);
  const ratio = source.naturalWidth / source.naturalHeight;
  const frameRatio = Math.min(WIDEST, Math.max(TALLEST, ratio));
  const frameW = ratio < frameRatio ? source.naturalHeight * frameRatio : source.naturalWidth;
  const frameH = ratio > frameRatio ? source.naturalWidth / frameRatio : source.naturalHeight;
  const scale = Math.min(1, LONGEST / Math.max(frameW, frameH));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(frameW * scale));
  canvas.height = Math.max(1, Math.round(frameH * scale));
  const draw = canvas.getContext("2d");
  if (!draw) throw new Error("Photo taiyar nahi hui. Dobara try karein.");
  draw.fillStyle = "#fff";
  draw.fillRect(0, 0, canvas.width, canvas.height);
  const w = source.naturalWidth * scale;
  const h = source.naturalHeight * scale;
  draw.drawImage(source, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  for (const quality of [0.9, 0.8, 0.7, 0.55, 0.4]) {
    const image = canvas.toDataURL("image/jpeg", quality);
    if (image.length <= MAX_IMAGE_CHARS) return { image, width: canvas.width, height: canvas.height };
  }
  throw new Error("Photo bahut badi hai. Dusri photo chunein.");
}
