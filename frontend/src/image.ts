// image.ts - shrink a photo in the browser so it can be stored in Firestore
// (documents hold at most 1 MB). Returns data URLs.

export interface ArtworkPhoto {
  full: string;
  thumb: string;
}

function encode(bitmap: ImageBitmap, maxSide: number, maxChars: number): string {
  let side = maxSide;
  for (;;) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser cannot process images');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.72, 0.58]) {
      let url = canvas.toDataURL('image/webp', quality);
      // Safari cannot write WebP and hands back a PNG instead
      if (!url.startsWith('data:image/webp')) url = canvas.toDataURL('image/jpeg', quality);
      if (url.length <= maxChars) return url;
    }
    side = Math.round(side * 0.8);
  }
}

export async function preparePhoto(file: File): Promise<ArtworkPhoto> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('That image could not be read. Try a different photo.');
  }
  try {
    return { full: encode(bitmap, 1600, 700_000), thumb: encode(bitmap, 480, 45_000) };
  } finally {
    bitmap.close();
  }
}
