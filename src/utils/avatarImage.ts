export const MAX_AVATAR_DATA_URL_LENGTH = 60000;
const VALID_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

function encodeSquareAvatar(
  img: HTMLImageElement,
  size: number,
  quality: number,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  // White matte behind transparent PNG/WebP before JPEG encoding
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const side = Math.min(srcW, srcH);
  const sx = Math.max(0, (srcW - side) / 2);
  const sy = Math.max(0, (srcH - side) / 2);

  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', quality);
}

export async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, or WebP).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);

    const attempts: Array<[number, number]> = [
      [200, 0.82],
      [200, 0.72],
      [200, 0.6],
      [160, 0.68],
      [160, 0.52],
      [128, 0.55],
      [128, 0.4],
    ];

    for (const [size, quality] of attempts) {
      const candidate = encodeSquareAvatar(img, size, quality);
      if (candidate.length <= MAX_AVATAR_DATA_URL_LENGTH && VALID_DATA_URL_REGEX.test(candidate)) {
        return candidate;
      }
    }

    throw new Error('Image is still too large after compression. Please pick a smaller photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function isValidCompressedAvatarDataUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  return value.length <= MAX_AVATAR_DATA_URL_LENGTH && VALID_DATA_URL_REGEX.test(value);
}
