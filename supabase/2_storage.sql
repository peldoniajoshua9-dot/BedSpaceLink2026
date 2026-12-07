-- Photo storage for room listings. Run once in the Supabase SQL Editor (safe to re-run).
-- Anyone can VIEW photos (tenants need to see them); only a verified landlord can
-- upload, replace or delete files inside their OWN folder (named after their user id).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('room-photos', 'room-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "room photos are public" on storage.objects;
create policy "room photos are public" on storage.objects
  for select using (bucket_id = 'room-photos');

drop policy if exists "landlords upload own room photos" on storage.objects;
create policy "landlords upload own room photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'room-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_active_landlord()
  );

drop policy if exists "landlords update own room photos" on storage.objects;
create policy "landlords update own room photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'room-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "landlords delete own room photos" on storage.objects;
create policy "landlords delete own room photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'room-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Admins may delete any room photo (used when they remove an inappropriate photo).
drop policy if exists "admins delete room photos" on storage.objects;
create policy "admins delete room photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'room-photos' and public.is_admin());

-- ---------------------------------------------------------------------------------
-- Landlord verification documents (business permit + government ID). PRIVATE bucket:
-- only the landlord who uploaded a file and admins can open it.
-- ---------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('landlord-documents', 'landlord-documents', false, 5242880,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "owner or admin reads landlord documents" on storage.objects;
create policy "owner or admin reads landlord documents" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'landlord-documents'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "pending landlord uploads documents" on storage.objects;
create policy "pending landlord uploads documents" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'landlord-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_pending_landlord()
  );

drop policy if exists "pending landlord deletes documents" on storage.objects;
create policy "pending landlord deletes documents" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'landlord-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_pending_landlord()
  );
