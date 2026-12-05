export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_PHOTOS_PER_ROOM = 8;
export const PHOTO_BUCKET = 'room-photos';

const MAX_SOURCE_BYTES = 15 * 1024 * 1024; // what we accept from the picker
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // bucket limit
const MAX_DIMENSION = 1600;

/**
 * Validates a picked image and shrinks it (max 1600px, JPEG) so phone photos
 * upload quickly and fit the 5 MB bucket limit. Throws an Error with a
 * user-readable message.
 */
export async function prepareImage(file: File): Promise<Blob> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new Error(`${file.name}: only JPG, PNG or WebP images are allowed.`);
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error(`${file.name}: image is larger than 15 MB.`);
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`${file.name}: this image could not be read.`);
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error(`${file.name}: this browser cannot process images.`);
  }
  ctx.fillStyle = '#ffffff'; // flatten transparent PNGs
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.85)
  );
  if (!blob) throw new Error(`${file.name}: could not prepare this image.`);
  if (blob.size > MAX_UPLOAD_BYTES) {
    throw new Error(`${file.name}: still larger than 5 MB after resizing.`);
  }
  return blob;
}
