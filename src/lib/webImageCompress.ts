const COMPRESSIBLE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MIN_COMPRESS_BYTES = 300 * 1024;
const SKIP_IF_SMALLER_BYTES = 1.2 * 1024 * 1024;

export async function compressImageFileWeb(
  file: File,
  opts?: { maxDim?: number; quality?: number }
): Promise<File> {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof createImageBitmap !== 'function') {
    return file;
  }
  if (!file || !COMPRESSIBLE_TYPES.has((file.type || '').toLowerCase())) {
    return file;
  }
  if (file.size < MIN_COMPRESS_BYTES) {
    return file;
  }

  const maxDim = opts?.maxDim ?? 1600;
  const quality = opts?.quality ?? 0.82;

  let bmp: ImageBitmap | null = null;
  let canvas: HTMLCanvasElement | null = null;

  try {
    bmp = await createImageBitmap(file);
    const { width, height } = bmp;
    const largest = Math.max(width, height);

    if (largest <= maxDim && file.size < SKIP_IF_SMALLER_BYTES) {
      bmp.close();
      bmp = null;
      return file;
    }

    const scale = largest > maxDim ? maxDim / largest : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bmp.close();
      bmp = null;
      canvas.width = 0;
      canvas.height = 0;
      return file;
    }

    ctx.drawImage(bmp, 0, 0, targetW, targetH);
    bmp.close();
    bmp = null;

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas!.toBlob((result) => resolve(result), 'image/jpeg', quality);
    });

    canvas.width = 0;
    canvas.height = 0;
    canvas = null;

    if (!blob || blob.size === 0 || blob.size >= file.size) {
      return file;
    }

    const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
    return new File([blob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: file.lastModified || Date.now(),
    });
  } catch {
    if (bmp) {
      try {
        bmp.close();
      } catch {}
    }
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    return file;
  }
}
