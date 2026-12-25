const SIZE = 512;

/** Fits any picture into a white square, never cropping it. Google needs a square logo of at least 128px. */
export async function prepareLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("Ye photo nahi khuli. JPG ya PNG photo chunein."));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const draw = canvas.getContext("2d");
    if (!draw || !image.naturalWidth) throw new Error("Logo taiyar nahi hua. Dobara try karein.");
    draw.fillStyle = "#fff";
    draw.fillRect(0, 0, SIZE, SIZE);
    const scale = SIZE / Math.max(image.naturalWidth, image.naturalHeight);
    const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
    draw.drawImage(image, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
    return canvas.toDataURL("image/jpeg", 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}
