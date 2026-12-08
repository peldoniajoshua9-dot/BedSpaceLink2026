import { supabase } from './supabase';
import type { RoomPhotoItem } from '../types/bedspace';

const BUCKET = 'room-photos';
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_INPUT_BYTES = 15 * 1024 * 1024; // photos are shrunk before upload
const MAX_EDGE = 1600;

/** Most photos a landlord can put on one room. */
export const MAX_PHOTOS = 8;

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
      throw new Error('Photo storage is not set up yet. Run 2_storage.sql in the Supabase SQL Editor.');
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

/**
 * Uploads every new photo in `items` (a few at a time) and returns the final ordered list of
 * addresses. If any upload fails, the ones that already went up are deleted and the error is thrown.
 * `uploaded` lists the new files, so the caller can delete them if a later step fails.
 */
export async function uploadPhotoItems(
  userId: string,
  items: RoomPhotoItem[]
): Promise<{ urls: string[]; uploaded: string[] }> {
  const urls = items.map((item) => item.url ?? '');
  const uploaded: string[] = [];
  const pending = items.flatMap((item, index) => (item.file ? [{ file: item.file, index }] : []));
  const state: { failure: unknown; next: number } = { failure: null, next: 0 };

  async function worker() {
    while (state.failure === null) {
      const job = pending[state.next++];
      if (!job) return;
      try {
        const url = await uploadRoomPhoto(userId, job.file);
        urls[job.index] = url;
        uploaded.push(url);
      } catch (e) {
        state.failure = e ?? new Error('Could not upload a photo.');
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, pending.length) }, worker));

  if (state.failure !== null) {
    await Promise.all(uploaded.map((u) => removeRoomPhoto(u)));
    throw state.failure;
  }
  return { urls, uploaded };
}
