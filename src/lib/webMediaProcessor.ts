/**
 * Web Media Processor
 * Handles client-side image compression, HEIF/HEIC transcoding,
 * and local preview generation for Web browsers.
 */

let heic2anyLoadingPromise: Promise<any> | null = null;

async function getHeic2Any(): Promise<any> {
  if (typeof window === "undefined") return null;
  if ((window as any).heic2any) return (window as any).heic2any;
  if (heic2anyLoadingPromise) return heic2anyLoadingPromise;

  heic2anyLoadingPromise = new Promise((resolve) => {
    try {
      const existingScript = document.querySelector('script[src*="heic2any"]');
      if (existingScript) {
        existingScript.addEventListener("load", () => resolve((window as any).heic2any));
        existingScript.addEventListener("error", () => resolve(null));
        return;
      }
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js";
      script.async = true;
      script.onload = () => resolve((window as any).heic2any);
      script.onerror = () => {
        console.warn("[webMediaProcessor] Failed to load heic2any from CDN");
        resolve(null);
      };
      document.head.appendChild(script);
    } catch (e) {
      console.warn("[webMediaProcessor] Error injecting heic2any script:", e);
      resolve(null);
    }
  });

  return heic2anyLoadingPromise;
}

export function isHeicOrHeif(item: any): boolean {
  if (!item) return false;
  const name = (typeof item === "string" ? item : (item.name || "")).toLowerCase();
  const type = (typeof item === "object" && item.type ? item.type : "").toLowerCase();
  return (
    name.endsWith(".heic") ||
    name.endsWith(".heif") ||
    type === "image/heic" ||
    type === "image/heif" ||
    type === "image/heic-sequence" ||
    type === "image/heif-sequence"
  );
}

export async function convertHeicToJpegWeb(blobOrFile: Blob | File): Promise<Blob> {
  if (typeof window === "undefined") return blobOrFile;
  try {
    const heic2any = await getHeic2Any();
    if (!heic2any) {
      console.warn("[webMediaProcessor] heic2any not available, returning original file");
      return blobOrFile;
    }
    const conversionResult = await heic2any({
      blob: blobOrFile,
      toType: "image/jpeg",
      quality: 0.88,
    });
    const resultBlob = Array.isArray(conversionResult) ? conversionResult[0] : conversionResult;
    return resultBlob;
  } catch (err) {
    console.warn("[webMediaProcessor] HEIC to JPEG conversion failed:", err);
    return blobOrFile;
  }
}

export async function compressImageWeb(
  fileOrBlob: Blob | File | string,
  maxWidth = 1280,
  maxHeight = 1280,
  quality = 0.72
): Promise<{ blob: Blob; width: number; height: number; previewUrl: string }> {
  if (typeof window === "undefined") {
    const emptyBlob = typeof fileOrBlob === "string" ? new Blob() : (fileOrBlob as Blob);
    return { blob: emptyBlob, width: 0, height: 0, previewUrl: typeof fileOrBlob === "string" ? fileOrBlob : "" };
  }

  let sourceBlob: Blob | null = null;
  if (typeof fileOrBlob !== "string") {
    if (isHeicOrHeif(fileOrBlob)) {
      sourceBlob = await convertHeicToJpegWeb(fileOrBlob);
    } else {
      sourceBlob = fileOrBlob;
    }
  }

  return new Promise((resolve, reject) => {
    const img = new (window as any).Image();
    let objectUrl = "";

    if (sourceBlob) {
      objectUrl = URL.createObjectURL(sourceBlob);
      img.src = objectUrl;
    } else if (typeof fileOrBlob === "string") {
      img.src = fileOrBlob;
    }

    img.onload = () => {
      let { width, height } = img;
      if (width > maxWidth || height > maxHeight) {
        if (width / height > maxWidth / maxHeight) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        const fallback = sourceBlob || (fileOrBlob as Blob);
        const fallbackUrl = objectUrl || URL.createObjectURL(fallback);
        resolve({ blob: fallback, width: img.width, height: img.height, previewUrl: fallbackUrl });
        return;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (compressedBlob) => {
          if (objectUrl) {
            try {
              URL.revokeObjectURL(objectUrl);
            } catch (e) {}
          }
          if (compressedBlob) {
            const previewUrl = URL.createObjectURL(compressedBlob);
            resolve({ blob: compressedBlob, width, height, previewUrl });
          } else {
            const fallback = sourceBlob || (fileOrBlob as Blob);
            const fallbackUrl = URL.createObjectURL(fallback);
            resolve({ blob: fallback, width, height, previewUrl: fallbackUrl });
          }
        },
        "image/jpeg",
        quality
      );
    };

    img.onerror = (e: any) => {
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch (err) {}
      }
      reject(e);
    };
  });
}
