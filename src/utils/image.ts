export interface PreparedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
}

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function isAcceptedImageType(type: string): boolean {
  return ACCEPTED_TYPES.includes(type.toLowerCase());
}

/**
 * Reads an image file and scales it down to a reasonable max dimension so
 * uploads are fast and fit comfortably inside localStorage and API limits.
 */
export function prepareImageFile(file: File, maxDimension = 1280, quality = 0.84): Promise<PreparedImage> {
  return new Promise((resolve, reject) => {
    if (!isAcceptedImageType(file.type)) {
      reject(new Error('Unsupported format. Please choose a JPEG, PNG, WebP, or GIF image.'));
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('File exceeds 12 MB. Please select a smaller photograph.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const originalDataUrl = String(reader.result);
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const base64 = originalDataUrl.split(',')[1] ?? '';
          resolve({dataUrl: originalDataUrl, base64, mimeType: file.type});
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/png' && file.size < 900_000 ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outputMime, quality);
        const base64 = dataUrl.split(',')[1] ?? '';
        resolve({dataUrl, base64, mimeType: outputMime});
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Fetches a local bundled demonstration image path and converts it to base64
 * so judges can test the live Gemini AI classification endpoint in one click.
 */
export async function prepareImageFromUrl(url: string): Promise<PreparedImage> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Could not load the sample photograph.');
  }
  const blob = await response.blob();
  const mime = blob.type || 'image/jpeg';
  const file = new File([blob], 'sample.jpg', {type: mime});
  return prepareImageFile(file);
}
