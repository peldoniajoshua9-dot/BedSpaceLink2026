import { supabase } from './supabase';

const BUCKET = 'landlord-documents';
const MAX_BYTES = 5 * 1024 * 1024;
const EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

export type DocKind = 'business_permit' | 'government_id';

export const DOC_KINDS: { kind: DocKind; label: string; hint: string }[] = [
  {
    kind: 'business_permit',
    label: 'Business permit',
    hint: 'Mayor’s permit or barangay business clearance for your property.',
  },
  {
    kind: 'government_id',
    label: 'Government ID',
    hint: 'A valid ID of the property owner, such as a passport, driver’s license or UMID.',
  },
];

export interface LandlordDoc {
  kind: DocKind;
  path: string;
  fileName: string;
  uploadedAt: string;
}

interface DocRow {
  kind: DocKind;
  path: string;
  file_name: string;
  uploaded_at: string;
}

export function docProblem(file: File): string | null {
  if (!EXTENSION[file.type]) return 'Choose a JPG, PNG, WebP or PDF file.';
  if (file.size > MAX_BYTES) return 'That file is too large. Choose one under 5 MB.';
  return null;
}

export const isPdf = (path: string) => path.toLowerCase().endsWith('.pdf');

const toDoc = (r: DocRow): LandlordDoc => ({
  kind: r.kind,
  path: r.path,
  fileName: r.file_name,
  uploadedAt: r.uploaded_at,
});

/** The signed-in landlord's own uploaded documents. */
export async function fetchOwnDocs(userId: string): Promise<LandlordDoc[]> {
  const { data, error } = await supabase
    .from('landlord_documents')
    .select('kind, path, file_name, uploaded_at')
    .eq('landlord_id', userId);
  if (error) throw new Error(error.message);
  return ((data ?? []) as DocRow[]).map(toDoc);
}

/** Uploads (or replaces) one document. */
export async function saveDoc(userId: string, kind: DocKind, file: File, previousPath?: string): Promise<void> {
  const problem = docProblem(file);
  if (problem) throw new Error(problem);

  const path = `${userId}/${kind}-${crypto.randomUUID()}.${EXTENSION[file.type]}`;
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: '3600' });
  if (uploadError) {
    if (/bucket not found/i.test(uploadError.message)) {
      throw new Error('Document storage is not set up yet. Run 2_storage.sql in the Supabase SQL Editor.');
    }
    throw new Error(uploadError.message);
  }

  const { error: rowError } = await supabase
    .from('landlord_documents')
    .upsert(
      { landlord_id: userId, kind, path, file_name: file.name.slice(0, 120), uploaded_at: new Date().toISOString() },
      { onConflict: 'landlord_id,kind' }
    );
  if (rowError) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw new Error(rowError.message);
  }
  if (previousPath) await supabase.storage.from(BUCKET).remove([previousPath]);
}

export async function removeDoc(userId: string, doc: LandlordDoc): Promise<void> {
  const { error } = await supabase.from('landlord_documents').delete().eq('landlord_id', userId).eq('kind', doc.kind);
  if (error) throw new Error(error.message);
  await supabase.storage.from(BUCKET).remove([doc.path]);
}

/** A temporary (5 minute) link to a private file. */
export async function signedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300);
  if (error || !data) throw new Error(error?.message ?? 'Could not open the file.');
  return data.signedUrl;
}
