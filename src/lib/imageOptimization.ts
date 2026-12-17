const MAX_EDGE = 1600;
const WEBP_QUALITY = 0.82;
const JPEG_QUALITY = 0.85;

/** Said when the browser can't read the picture (an iPhone HEIC photo in Chrome, a TIFF scan, a damaged file). */
export const UNREADABLE_PHOTO = "This photo can't be opened in this browser. Choose a JPG or PNG photo instead.";

/**
 * Converts browser-readable images to one bounded WebP before upload. Safari (iPhone included) can't
 * write WebP from a canvas and hands back a PNG several times the size instead (Dec 17, 2026: iPhone
 * uploads were 1-4 MB PNGs named .webp), so there it writes a JPEG; and a photo that already fits is
 * never swapped for a bigger file.
 */
export async function optimizeFundraiserImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(UNREADABLE_PHOTO);
  }
  const ratio = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * ratio));
  const height = Math.max(1, Math.round(bitmap.height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) { bitmap.close(); return file; }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const encode = (type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  let blob = await encode('image/webp', WEBP_QUALITY);
  if (!blob || blob.type !== 'image/webp') blob = await encode('image/jpeg', JPEG_QUALITY);
  if (!blob || (blob.type !== 'image/webp' && blob.type !== 'image/jpeg')) return file;
  if (ratio === 1 && blob.size >= file.size && (file.type === 'image/jpeg' || file.type === 'image/webp')) return file;
  const name = file.name.replace(/\.[^.]+$/, '') || 'fundraiser-photo';
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  return new File([blob], `${name}.${ext}`, { type: blob.type, lastModified: Date.now() });
}
