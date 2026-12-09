export interface TargetImageDimensions {
  width: number;
  height: number;
  resized: boolean;
}

export function calculateTargetDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxDimension = 900
): TargetImageDimensions {
  const safeMax = Math.max(64, Math.round(maxDimension));
  const w = Math.max(1, Math.round(naturalWidth));
  const h = Math.max(1, Math.round(naturalHeight));

  if (w <= safeMax && h <= safeMax) {
    return { width: w, height: h, resized: false };
  }

  if (w >= h) {
    const scale = safeMax / w;
    return {
      width: safeMax,
      height: Math.max(1, Math.round(h * scale)),
      resized: true,
    };
  }

  const scale = safeMax / h;
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: safeMax,
    resized: true,
  };
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('No se pudo leer la imagen.'));
      }
    };
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
    img.src = src;
  });
}

export interface CompressProductImageOptions {
  maxDimension?: number;
  quality?: number;
}

export async function compressProductImageFile(
  file: File,
  options: CompressProductImageOptions = {}
): Promise<string> {
  const maxDimension = options.maxDimension ?? 900;
  const quality = options.quality ?? 0.8;

  const originalDataUrl = await readFileAsDataUrl(file);
  if (
    typeof document === 'undefined' ||
    file.type === 'image/svg+xml'
  ) {
    return originalDataUrl;
  }

  try {
    const img = await loadImageElement(originalDataUrl);
    const { width, height, resized } = calculateTargetDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxDimension
    );

    // Skip re-encoding tiny images that are already lightweight
    if (!resized && file.size <= 160 * 1024) {
      return originalDataUrl;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return originalDataUrl;
    }

    // Fill white background before drawing in case of transparent PNG -> JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
    if (
      !resized &&
      compressedDataUrl.length >= originalDataUrl.length
    ) {
      return originalDataUrl;
    }
    return compressedDataUrl;
  } catch {
    return originalDataUrl;
  }
}
