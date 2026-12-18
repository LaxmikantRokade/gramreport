/**
 * Client-side image preparation for complaint photos.
 *
 * Live guest submission sends the photo through an Edge Function, which has a
 * hard request-size limit. Uploading a raw 5 MB phone photo as base64 would
 * exceed it (base64 is ~33% larger). We therefore downscale and re-encode
 * locally before preview, offline storage or upload.
 *
 * Demo mode also benefits: `localStorage` cannot hold several 5 MB data URLs.
 */

export const MAX_UPLOAD_BYTES = 1_500_000;
export const MAX_UPLOAD_DIMENSION = 1600;

const JPEG_QUALITIES = [0.82, 0.7, 0.55, 0.4];
const DIMENSIONS = [1600, 1200, 900, 700];

export interface PreparedImage {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileName: string;
  sizeBytes: number;
}

export type PrepareImageResult =
  | { ok: true; image: PreparedImage }
  | { ok: false; error: 'decode_failed' | 'too_large' | 'unsupported_type' };

/** Split a data URL into mime type + base64 payload without trusting the prefix. */
export function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = /^data:([a-z0-9.+/-]+);base64,([a-z0-9+/=\s]+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  return { mimeType: match[1].toLowerCase(), base64: match[2].replace(/\s+/g, '') };
}

/** Approximate decoded byte size of a base64 string. */
export function base64ByteLength(base64: string): number {
  const clean = base64.replace(/[^a-z0-9+/=]/gi, '');
  if (!clean) return 0;
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

function extensionFor(mimeType: string): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      // Fall through to the <img> decoder.
    }
  }

  if (typeof document === 'undefined' || typeof URL === 'undefined') return null;

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Downscale and re-encode an image so the resulting data URL is small enough
 * for the guest Edge Function and for `localStorage`.
 */
export async function prepareImageForUpload(file: File): Promise<PrepareImageResult> {
  const declared = (file.type || '').toLowerCase();
  const extension = (file.name.split('.').pop() || '').toLowerCase();
  const looksLikeImage =
    declared.startsWith('image/') || /^(jpe?g|png|webp|heic|heif)$/.test(extension);
  if (!looksLikeImage) return { ok: false, error: 'unsupported_type' };

  const source = await loadBitmap(file);
  if (!source) return { ok: false, error: 'decode_failed' };

  const sourceWidth = 'width' in source ? source.width : 0;
  const sourceHeight = 'height' in source ? source.height : 0;
  if (!sourceWidth || !sourceHeight) {
    if ('close' in source && typeof source.close === 'function') source.close();
    return { ok: false, error: 'decode_failed' };
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    if ('close' in source && typeof source.close === 'function') source.close();
    return { ok: false, error: 'decode_failed' };
  }

  try {
    for (const maxDimension of DIMENSIONS) {
      const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
      canvas.width = Math.max(1, Math.round(sourceWidth * scale));
      canvas.height = Math.max(1, Math.round(sourceHeight * scale));

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source as CanvasImageSource, 0, 0, canvas.width, canvas.height);

      for (const quality of JPEG_QUALITIES) {
        const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
        if (!blob) continue;
        if (blob.size > MAX_UPLOAD_BYTES) continue;

        const dataUrl = await blobToDataUrl(blob);
        if (!dataUrl) continue;

        return {
          ok: true,
          image: {
            dataUrl,
            mimeType: 'image/jpeg',
            fileName: `${file.name.replace(/\.[^.]+$/, '') || 'complaint'}.${extensionFor('image/jpeg')}`,
            sizeBytes: blob.size
          }
        };
      }
    }
  } finally {
    if ('close' in source && typeof source.close === 'function') source.close();
  }

  return { ok: false, error: 'too_large' };
}
