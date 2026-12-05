-- =====================================================================
-- Room photos: table + storage bucket + policies.
-- Run once in the Supabase SQL editor AFTER schema.sql. Safe to re-run.
-- =====================================================================

-- 1) Table: one row per uploaded photo. The lowest `position` is the cover.
create table if not exists public.room_photos (
  id           uuid primary key default gen_random_uuid(),
  room_id      uuid not null references public.rooms(id) on delete cascade,
  storage_path text not null unique,
  position     integer not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists room_photos_room_idx on public.room_photos (room_id, position);

-- At most 8 photos per room (also enforced in the UI).
create or replace function public.limit_room_photos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.room_photos where room_id = new.room_id) >= 8 then
    raise exception 'A room can have at most 8 photos.';
  end if;
  return new;
end $$;
drop trigger if exists room_photos_limit on public.room_photos;
create trigger room_photos_limit before insert on public.room_photos
  for each row execute function public.limit_room_photos();

-- 2) Row-level security (same visibility as the room itself).
alter table public.room_photos enable row level security;

drop policy if exists room_photos_select on public.room_photos;
create policy room_photos_select on public.room_photos for select to authenticated
  using (exists (select 1 from public.rooms r where r.id = room_id));

drop policy if exists room_photos_insert on public.room_photos;
create policy room_photos_insert on public.room_photos for insert to authenticated
  with check (
    public.is_active_landlord()
    and public.owns_room(room_id)
    and storage_path like (auth.uid()::text || '/%')
  );

drop policy if exists room_photos_update on public.room_photos;
create policy room_photos_update on public.room_photos for update to authenticated
  using (public.owns_room(room_id)) with check (public.owns_room(room_id));

drop policy if exists room_photos_delete on public.room_photos;
create policy room_photos_delete on public.room_photos for delete to authenticated
  using (public.owns_room(room_id) or public.is_admin());

-- 3) Storage bucket (public read so <img> tags work; 5 MB, images only).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('room-photos', 'room-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Files live under  <landlord uuid>/<room uuid>/<file>.jpg
drop policy if exists room_photos_obj_select on storage.objects;
create policy room_photos_obj_select on storage.objects for select to public
  using (bucket_id = 'room-photos');

drop policy if exists room_photos_obj_insert on storage.objects;
create policy room_photos_obj_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'room-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_active_landlord()
  );

drop policy if exists room_photos_obj_update on storage.objects;
create policy room_photos_obj_update on storage.objects for update to authenticated
  using (bucket_id = 'room-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists room_photos_obj_delete on storage.objects;
create policy room_photos_obj_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'room-photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- 4) Live updates so tenants see new photos without refreshing.
do $$
begin
  begin
    execute 'alter publication supabase_realtime add table public.room_photos';
  exception when duplicate_object or undefined_object then null;
  end;
end $$;
