// The same resizing the Notion sync applied: images over 2 MB shrink in up to two attempts.
import { rename, stat, unlink } from 'node:fs/promises';
import sharp from 'sharp';

export const MAX_SIZE_BYTES = 2 * 1024 * 1024;
const FALLBACK_WIDTH = 1920;
const SECOND_ATTEMPT_SCALE = 0.8;
const RESIZABLE = /\.(png|jpg|jpeg|gif|webp)$/i;

export function calculateFirstAttemptWidth(
  originalSizeBytes: number,
  targetSizeBytes: number,
  originalWidth: number | undefined,
): number {
  const scaleFactor = Math.sqrt(targetSizeBytes / originalSizeBytes);
  return Math.round((originalWidth ?? FALLBACK_WIDTH) * scaleFactor);
}

export function calculateSecondAttemptWidth(firstAttemptWidth: number): number {
  return Math.round(firstAttemptWidth * SECOND_ATTEMPT_SCALE);
}

/** Shrinks the image in place when it is over 2 MB. Returns whether it resized. */
export async function resizeIfOversized(filePath: string): Promise<boolean> {
  if (!RESIZABLE.test(filePath)) return false;
  const stats = await stat(filePath);
  if (stats.size <= MAX_SIZE_BYTES) return false;

  let tmp1: string | null = filePath + '.tmp';
  let tmp2: string | null = filePath + '.tmp2';
  try {
    const image = sharp(filePath);
    const metadata = await image.metadata();
    const newWidth = calculateFirstAttemptWidth(stats.size, MAX_SIZE_BYTES * 0.9, metadata.width);
    await image.resize(newWidth, null, { withoutEnlargement: true }).toFile(tmp1);

    if ((await stat(tmp1)).size > MAX_SIZE_BYTES) {
      const sharper = sharp(filePath).resize(calculateSecondAttemptWidth(newWidth), null, {
        withoutEnlargement: true,
      });
      const compressed =
        metadata.format === 'jpeg'
          ? sharper.jpeg({ quality: 80 })
          : metadata.format === 'webp'
            ? sharper.webp({ quality: 80 })
            : metadata.format === 'gif'
              ? sharper.gif()
              : sharper.png({ quality: 80, compressionLevel: 9 });
      await compressed.toFile(tmp2);
      const secondSize = (await stat(tmp2)).size;
      if (secondSize > MAX_SIZE_BYTES) {
        console.warn(`[image-resize] ${filePath}: still ${(secondSize / 1024 / 1024).toFixed(2)} MB after 2nd attempt`);
      }
      await rename(tmp2, filePath);
      tmp2 = null;
    } else {
      await rename(tmp1, filePath);
      tmp1 = null;
    }
  } finally {
    if (tmp1) await unlink(tmp1).catch(() => undefined);
    if (tmp2) await unlink(tmp2).catch(() => undefined);
  }
  return true;
}
