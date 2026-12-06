import { supabase } from './supabase';

const BUCKET = 'room-photos';
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_INPUT_BYTES = 15 * 1024 * 1024; // photos are shrunk before upload
const MAX_EDGE = 1600;

/** Returns an error message, or null if the file is acceptable. */
export function photoProblem(file: File): string | null {
  if (!ALLOWED.includes(file.type)) return 'Choose a JPG, PNG or WebP photo.';
  if (file.size > MAX_INPUT_BYTES) return 'That photo is too large. Choose one under 15 MB.';
  return null;
}

/** Shrinks big phone photos to ~1600px JPEG so uploads are fast and pages load quickly. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

/** Uploads a photo into the landlord's own folder and returns its public web address. */
export async function uploadRoomPhoto(userId: string, file: File): Promise<string> {
  const problem = photoProblem(file);
  if (problem) throw new Error(problem);
  const blob = await shrink(file);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) {
    if (/bucket not found/i.test(error.message)) {
      throw new Error('Photo storage is not set up yet. Run supabase/storage.sql in the Supabase SQL Editor.');
    }
    throw new Error(error.message);
  }
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Best-effort cleanup of an old photo (ignored if it isn't one of ours). */
export async function removeRoomPhoto(publicUrl: string): Promise<void> {
  const marker = `/${BUCKET}/`;
  const i = publicUrl.indexOf(marker);
  if (i === -1) return;
  const path = decodeURIComponent(publicUrl.slice(i + marker.length).split('?')[0]);
  await supabase.storage.from(BUCKET).remove([path]);
}
