import { matchesScreenshot, MAX_SCREENSHOT_BYTES } from '../engine/feedbackImage';

export interface FeedbackScreenshot {
  mime: string;
  data: string;
  width: number;
  height: number;
  bytes: number;
}

/** Copy pixels immediately after rendering, before the GPU drawing buffer is
 * discarded. Only canvas-encoded pixels leave here, never the original file. */
export async function makeScreenshot(source: File | (() => HTMLCanvasElement)): Promise<FeedbackScreenshot> {
  let image: ImageBitmap | HTMLCanvasElement;
  if (typeof source === 'function') {
    image = source();
  } else {
    const header = new Uint8Array(await source.slice(0, 12).arrayBuffer());
    if (!matchesScreenshot(source.type, header)) throw new Error('invalid_image');
    image = await createImageBitmap(source);
  }
  const canvas = document.createElement('canvas');
  try {
    if (!image.width || !image.height) throw new Error('empty_image');
    const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d')!;
    // JPEG has no alpha. Preserve dark text in screenshots with transparent backgrounds.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  } finally {
    if ('close' in image) image.close();
  }

  for (const quality of [0.88, 0.72, 0.52, 0.34, 0.2]) {
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob || blob.type !== 'image/jpeg' || blob.size > MAX_SCREENSHOT_BYTES) continue;
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    return {
      mime: blob.type, data: url.slice(url.indexOf(',') + 1),
      width: canvas.width, height: canvas.height, bytes: blob.size,
    };
  }
  throw new Error('encode_failed');
}
