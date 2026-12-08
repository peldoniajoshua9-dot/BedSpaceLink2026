-- BedspaceLink — Supabase schema, row-level security and server functions.
-- Run this whole file once in the Supabase SQL editor (or `supabase db push`).
-- Safe to re-run: objects use IF NOT EXISTS / CREATE OR REPLACE where possible.

create extension if not exists pgcrypto;

-- =====================================================================
-- Tables
-- =====================================================================

create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  full_name     text not null,
  email         text not null unique,
  mobile        text not null,
  role          text not null check (role in ('tenant','landlord','admin')),
  property_name text,
  status        text not null default 'active',
  created_at    timestamptz not null default now()
);
-- Account states: pending (landlord awaiting review), active, rejected, suspended.
alter table public.profiles drop constraint if exists profiles_status_check;
alter table public.profiles add constraint profiles_status_check
  check (status in ('active','pending','rejected','suspended'));
-- An admin confirms each new account's email address before the person can sign in.
-- Accounts that existed before this column are treated as confirmed (one-time backfill).
do $$
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'profiles' and column_name = 'email_confirmed'
  ) then
    alter table public.profiles add column email_confirmed boolean not null default false;
    update public.profiles set email_confirmed = true;
  end if;
end $$;

-- Only one admin can ever exist.
create unique index if not exists one_admin_only on public.profiles (role) where role = 'admin';

create table if not exists public.rooms (
  id             uuid primary key default gen_random_uuid(),
  landlord_id    uuid not null references public.profiles(id) on delete cascade,
  name           text not null,
  short_label    text not null,
  location       text not null,
  policy         text not null default 'Co-ed' check (policy in ('Female-only','Male-only','Co-ed')),
  rate           integer not null check (rate > 0),
  deposit        integer not null default 0 check (deposit >= 0),
  image          text not null default '',
  photos         text[] not null default '{}' check (cardinality(photos) <= 12),
  fallback_image text not null default '',
  base_match     integer not null default 80 check (base_match between 0 and 100),
  tags           text[] not null default '{}',
  amenities      text not null default '',
  created_at     timestamptz not null default now()
);

-- Admin can hide a listing from tenants without suspending the landlord.
alter table public.rooms add column if not exists is_hidden boolean not null default false;

-- Several photos per room. `photos` is the ordered gallery (first = cover); `image` always
-- mirrors the cover so older screens (reservations, admin) keep working. Max 12 here; the app allows 8.
alter table public.rooms add column if not exists photos text[] not null default '{}'
  check (cardinality(photos) <= 12);
-- Existing rooms: turn their single photo into a one-photo gallery.
update public.rooms set photos = array[image] where cardinality(photos) = 0 and image <> '';

-- Map pin for the room (optional).
alter table public.rooms add column if not exists latitude  double precision check (latitude  between -90  and 90);
alter table public.rooms add column if not exists longitude double precision check (longitude between -180 and 180);

create table if not exists public.beds (
  id      uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  code    text not null,
  status  text not null default 'Available' check (status in ('Available','Reserved','Occupied')),
  photo   text not null default '',
  unique (room_id, code)
);
-- Each bedspace has its own photo slot (address of a file in the room-photos bucket).
alter table public.beds add column if not exists photo text not null default '';

-- Who holds a bed. Kept apart from `beds` so tenants browsing listings
-- can see availability but never other tenants' names.
create table if not exists public.bed_assignments (
  bed_id      uuid primary key references public.beds(id) on delete cascade,
  tenant_id   uuid references public.profiles(id) on delete set null,
  tenant_name text not null
);

create sequence if not exists public.invoice_seq;
create sequence if not exists public.receipt_seq;

create table if not exists public.invoices (
  id             uuid primary key default gen_random_uuid(),
  invoice_no     text not null unique default
                   ('INV-' || extract(year from now())::int || '-' || lpad(nextval('public.invoice_seq')::text, 4, '0')),
  landlord_id    uuid not null references public.profiles(id) on delete cascade,
  tenant_id      uuid references public.profiles(id) on delete set null,
  tenant_name    text not null,
  bed_id         uuid references public.beds(id) on delete set null,
  bed_label      text not null,
  due_date       date not null,
  billed         integer not null check (billed >= 0),
  paid           integer not null default 0 check (paid >= 0),
  status         text not null default 'Unpaid'
                   check (status in ('Paid','Partial deposit','Unpaid','Overdue')),
  receipt_number text,
  channel        text,
  created_at     timestamptz not null default now()
);
-- A bed is billed at most once per due date.
create unique index if not exists invoices_bed_due_once on public.invoices (bed_id, due_date) where bed_id is not null;

create table if not exists public.receipts (
  id             uuid primary key default gen_random_uuid(),
  receipt_number text not null unique default
                   ('BSL-' || extract(year from now())::int || '-' || lpad(nextval('public.receipt_seq')::text, 5, '0')),
  invoice_id     uuid references public.invoices(id) on delete set null,
  landlord_id    uuid not null references public.profiles(id) on delete cascade,
  tenant_id      uuid references public.profiles(id) on delete set null,
  tenant_name    text not null,
  bed_label      text not null,
  amount         integer not null check (amount > 0),
  channel        text not null,
  created_at     timestamptz not null default now()
);

create table if not exists public.notifications (
  id           uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  channel      text not null check (channel in ('SMS','Email')),
  body         text not null,
  read         boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists notifications_recipient_idx on public.notifications (recipient_id, created_at desc);

-- Verification documents uploaded by landlords (files live in the private
-- 'landlord-documents' storage bucket; see 2_storage.sql).
create table if not exists public.landlord_documents (
  id          uuid primary key default gen_random_uuid(),
  landlord_id uuid not null references public.profiles(id) on delete cascade,
  kind        text not null check (kind in ('business_permit','government_id')),
  path        text not null,
  file_name   text not null,
  uploaded_at timestamptz not null default now(),
  unique (landlord_id, kind)
);

-- People who asked for a password reset. An admin sends them the link.
create table if not exists public.password_reset_requests (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references public.profiles(id) on delete cascade,
  requested_at timestamptz not null default now(),
  handled_at   timestamptz
);
create index if not exists password_reset_open_idx on public.password_reset_requests (profile_id) where handled_at is null;

-- Record of admin actions (verify, reject, suspend, reactivate).
create table if not exists public.audit_log (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references public.profiles(id) on delete set null,
  actor_name  text not null,
  action      text not null,
  target_id   uuid references public.profiles(id) on delete set null,
  target_name text not null,
  detail      text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

-- =====================================================================
-- Helper functions used by policies
-- =====================================================================

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and status = 'active');
$$;

create or replace function public.is_active_landlord() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'landlord' and status = 'active' and email_confirmed);
$$;

create or replace function public.is_pending_landlord() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'landlord' and status = 'pending' and email_confirmed);
$$;

create or replace function public.landlord_is_active(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = p_id and status = 'active');
$$;

create or replace function public.owns_room(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.rooms where id = p_room and landlord_id = auth.uid());
$$;

-- Lets the sign-up screen know whether the first admin can still be created.
create or replace function public.has_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where role = 'admin');
$$;

-- =====================================================================
-- Row-level security. Clients can READ what they are allowed to see;
-- every change goes through the functions further below.
-- =====================================================================

alter table public.profiles        enable row level security;
alter table public.rooms           enable row level security;
alter table public.beds            enable row level security;
alter table public.bed_assignments enable row level security;
alter table public.invoices        enable row level security;
alter table public.receipts        enable row level security;
alter table public.notifications   enable row level security;
alter table public.audit_log       enable row level security;
alter table public.landlord_documents enable row level security;
alter table public.password_reset_requests enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists rooms_select on public.rooms;
create policy rooms_select on public.rooms for select to authenticated
  using (landlord_id = auth.uid() or public.is_admin()
         or (not is_hidden and public.landlord_is_active(landlord_id)));
drop policy if exists rooms_insert on public.rooms;
create policy rooms_insert on public.rooms for insert to authenticated
  with check (landlord_id = auth.uid() and public.is_active_landlord());
drop policy if exists rooms_update on public.rooms;
create policy rooms_update on public.rooms for update to authenticated
  using (landlord_id = auth.uid()) with check (landlord_id = auth.uid());
drop policy if exists rooms_delete on public.rooms;
create policy rooms_delete on public.rooms for delete to authenticated
  using (landlord_id = auth.uid());

drop policy if exists beds_select on public.beds;
create policy beds_select on public.beds for select to authenticated
  using (exists (select 1 from public.rooms r where r.id = room_id));
drop policy if exists beds_insert on public.beds;
create policy beds_insert on public.beds for insert to authenticated
  with check (public.owns_room(room_id));
drop policy if exists beds_delete on public.beds;
create policy beds_delete on public.beds for delete to authenticated
  using (public.owns_room(room_id));

drop policy if exists assignments_select on public.bed_assignments;
create policy assignments_select on public.bed_assignments for select to authenticated
  using (
    tenant_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.beds b where b.id = bed_id and public.owns_room(b.room_id))
  );

drop policy if exists invoices_select on public.invoices;
create policy invoices_select on public.invoices for select to authenticated
  using (tenant_id = auth.uid() or landlord_id = auth.uid() or public.is_admin());

drop policy if exists receipts_select on public.receipts;
create policy receipts_select on public.receipts for select to authenticated
  using (tenant_id = auth.uid() or landlord_id = auth.uid() or public.is_admin());

drop policy if exists docs_select on public.landlord_documents;
create policy docs_select on public.landlord_documents for select to authenticated
  using (landlord_id = auth.uid() or public.is_admin());
drop policy if exists docs_insert on public.landlord_documents;
create policy docs_insert on public.landlord_documents for insert to authenticated
  with check (landlord_id = auth.uid() and public.is_pending_landlord());
drop policy if exists docs_update on public.landlord_documents;
create policy docs_update on public.landlord_documents for update to authenticated
  using (landlord_id = auth.uid() and public.is_pending_landlord())
  with check (landlord_id = auth.uid() and public.is_pending_landlord());
drop policy if exists docs_delete on public.landlord_documents;
create policy docs_delete on public.landlord_documents for delete to authenticated
  using (landlord_id = auth.uid() and public.is_pending_landlord());

drop policy if exists reset_requests_select on public.password_reset_requests;
create policy reset_requests_select on public.password_reset_requests for select to authenticated
  using (public.is_admin());

drop policy if exists audit_select on public.audit_log;
create policy audit_select on public.audit_log for select to authenticated
  using (public.is_admin());

drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
  using (recipient_id = auth.uid());

-- =====================================================================
-- New auth user -> profile (+ notify admins about landlord applications)
-- =====================================================================

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role   text := coalesce(new.raw_user_meta_data->>'role', 'tenant');
  v_name   text := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1));
  v_prop   text := nullif(trim(new.raw_user_meta_data->>'property_name'), '');
begin
  if v_role not in ('tenant','landlord','admin') then v_role := 'tenant'; end if;
  if v_role = 'admin' and exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'An admin account already exists.';
  end if;
  if v_role = 'landlord' and v_prop is null then
    raise exception 'Enter your property or dormitory name.';
  end if;

  insert into public.profiles (id, full_name, email, mobile, role, property_name, status, email_confirmed)
  values (
    new.id, v_name, lower(new.email),
    coalesce(new.raw_user_meta_data->>'mobile', ''),
    v_role,
    case when v_role = 'landlord' then v_prop end,
    case when v_role = 'landlord' then 'pending' else 'active' end,
    (v_role = 'admin')
  );

  if v_role <> 'admin' then
    insert into public.notifications (recipient_id, channel, body)
    select id, 'Email',
           'New ' || v_role || ' account ' || coalesce(v_prop, v_name) || ' is waiting for email confirmation.'
    from public.profiles where role = 'admin';
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- Server functions (all changes go through these)
-- =====================================================================

-- Reserve a bed and record the deposit, atomically. Locks the bed row so two
-- tenants can never reserve the same bed.
create or replace function public.reserve_bed(p_bed_id uuid, p_amount integer, p_channel text, p_phone text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_me   public.profiles;
  v_bed  public.beds;
  v_room public.rooms;
  v_paid integer;
  v_label text;
  v_inv  public.invoices;
  v_rec  public.receipts;
begin
  select * into v_me from public.profiles where id = auth.uid() and status = 'active' and email_confirmed;
  if not found or v_me.role <> 'tenant' then raise exception 'Only tenants can reserve a bedspace.'; end if;
  if p_amount is null or p_amount < 1 then raise exception 'Enter a valid deposit amount.'; end if;

  select * into v_bed from public.beds where id = p_bed_id for update;
  if not found then raise exception 'Bedspace not found.'; end if;
  select * into v_room from public.rooms where id = v_bed.room_id;
  if v_room.is_hidden or not public.landlord_is_active(v_room.landlord_id) then raise exception 'Bedspace not found.'; end if;
  if v_bed.status <> 'Available' then raise exception 'This bedspace is no longer available.'; end if;

  v_paid  := least(v_room.rate, p_amount);
  v_label := v_room.short_label || '-' || v_bed.code;

  update public.beds set status = 'Reserved' where id = v_bed.id;
  insert into public.bed_assignments (bed_id, tenant_id, tenant_name)
    values (v_bed.id, v_me.id, v_me.full_name)
    on conflict (bed_id) do update set tenant_id = excluded.tenant_id, tenant_name = excluded.tenant_name;

  insert into public.invoices (landlord_id, tenant_id, tenant_name, bed_id, bed_label, due_date, billed, paid, status, channel)
  values (v_room.landlord_id, v_me.id, v_me.full_name, v_bed.id, v_label,
          (date_trunc('month', now()) + interval '1 month' + interval '9 days')::date,
          v_room.rate, v_paid, case when v_paid >= v_room.rate then 'Paid' else 'Partial deposit' end, p_channel)
  returning * into v_inv;

  insert into public.receipts (invoice_id, landlord_id, tenant_id, tenant_name, bed_label, amount, channel)
  values (v_inv.id, v_room.landlord_id, v_me.id, v_me.full_name, v_label, v_paid, p_channel)
  returning * into v_rec;
  update public.invoices set receipt_number = v_rec.receipt_number where id = v_inv.id;

  insert into public.notifications (recipient_id, channel, body) values
    (v_me.id, 'SMS', 'Deposit of PHP ' || v_paid || ' recorded for ' || v_label || ' (' || v_rec.receipt_number || ') to ' || coalesce(p_phone, '') || '.'),
    (v_room.landlord_id, 'Email', v_me.full_name || ' reserved ' || v_label || ' (' || v_rec.receipt_number || ').');

  return json_build_object(
    'receiptNumber', v_rec.receipt_number,
    'bedLabel', v_room.name || ' (' || v_bed.code || ')',
    'tenantName', v_me.full_name,
    'amount', v_paid,
    'channel', p_channel,
    'timestamp', v_rec.created_at,
    'invoiceId', v_inv.invoice_no
  );
end $$;

-- Landlord (or admin) records a payment against an invoice.
create or replace function public.record_payment(p_invoice_no text, p_amount integer)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_inv public.invoices;
  v_new integer;
  v_rec public.receipts;
begin
  select * into v_inv from public.invoices where invoice_no = p_invoice_no for update;
  if not found or v_inv.landlord_id <> auth.uid() then
    raise exception 'Invoice not found.';
  end if;
  if p_amount is null or p_amount < 1 then raise exception 'Enter a valid amount.'; end if;

  v_new := least(v_inv.billed, v_inv.paid + p_amount);
  insert into public.receipts (invoice_id, landlord_id, tenant_id, tenant_name, bed_label, amount, channel)
  values (v_inv.id, v_inv.landlord_id, v_inv.tenant_id, v_inv.tenant_name, v_inv.bed_label,
          v_new - v_inv.paid, coalesce(v_inv.channel, 'GCash'))
  returning * into v_rec;

  update public.invoices
     set paid = v_new,
         status = case when v_new >= billed then 'Paid' else 'Partial deposit' end,
         receipt_number = v_rec.receipt_number,
         channel = coalesce(channel, 'GCash')
   where id = v_inv.id;

  insert into public.notifications (recipient_id, channel, body)
  select r, 'SMS', 'Payment of PHP ' || (v_new - v_inv.paid) || ' recorded for ' || v_inv.invoice_no || ' (' || v_rec.receipt_number || ').'
  from unnest(array[v_inv.tenant_id, v_inv.landlord_id]) as r where r is not null;

  return json_build_object(
    'receiptNumber', v_rec.receipt_number, 'bedLabel', v_inv.bed_label, 'tenantName', v_inv.tenant_name,
    'amount', v_new - v_inv.paid, 'channel', coalesce(v_inv.channel, 'GCash'),
    'timestamp', v_rec.created_at, 'invoiceId', v_inv.invoice_no
  );
end $$;

-- Landlord (or admin) cycles Available -> Reserved -> Occupied -> Available.
create or replace function public.cycle_bed_status(p_bed_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_bed  public.beds;
  v_next text;
begin
  select b.* into v_bed from public.beds b join public.rooms r on r.id = b.room_id
   where b.id = p_bed_id and r.landlord_id = auth.uid() for update of b;
  if not found then raise exception 'Bedspace not found.'; end if;

  v_next := case v_bed.status when 'Available' then 'Reserved' when 'Reserved' then 'Occupied' else 'Available' end;
  update public.beds set status = v_next where id = v_bed.id;

  if v_next = 'Available' then
    delete from public.bed_assignments where bed_id = v_bed.id;
  else
    insert into public.bed_assignments (bed_id, tenant_id, tenant_name)
    values (v_bed.id, null, 'Assigned Tenant') on conflict (bed_id) do nothing;
  end if;
  return v_next;
end $$;

-- Bills every Occupied bed (that has a tenant and is not yet billed for p_due).
create or replace function public.generate_monthly_invoices(p_due date)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
begin
  if not public.is_active_landlord() then raise exception 'Only landlords can generate invoices.'; end if;

  with ins as (
    insert into public.invoices (landlord_id, tenant_id, tenant_name, bed_id, bed_label, due_date, billed, paid, status)
    select r.landlord_id, a.tenant_id, a.tenant_name, b.id, r.short_label || '-' || b.code, p_due, r.rate, 0, 'Unpaid'
      from public.beds b
      join public.rooms r on r.id = b.room_id
      join public.bed_assignments a on a.bed_id = b.id
     where b.status = 'Occupied' and r.landlord_id = auth.uid()
    on conflict (bed_id, due_date) where bed_id is not null do nothing
    returning landlord_id
  )
  select count(*) into v_count from ins;

  if v_count > 0 then
    insert into public.notifications (recipient_id, channel, body)
    values (auth.uid(), 'Email', v_count || ' monthly invoice' || case when v_count = 1 then '' else 's' end || ' generated for ' || to_char(p_due, 'Mon DD, YYYY') || '.');
  end if;
  return v_count;
end $$;

-- Admin approves a landlord application.
create or replace function public.verify_landlord(p_profile_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_name  text;
  v_actor text;
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  if (select count(*) from public.landlord_documents where landlord_id = p_profile_id) < 2 then
    raise exception 'This landlord has not uploaded both the business permit and the government ID yet.';
  end if;
  select full_name into v_actor from public.profiles where id = auth.uid();
  update public.profiles set status = 'active'
   where id = p_profile_id and role = 'landlord' and status in ('pending','rejected')
   returning coalesce(property_name, full_name) into v_name;
  if not found then raise exception 'Application not found.'; end if;
  insert into public.notifications (recipient_id, channel, body) values
    (p_profile_id, 'Email', 'Your landlord account ' || v_name || ' has been verified. You can now sign in.'),
    (auth.uid(),   'Email', 'Landlord account ' || v_name || ' verified and activated.');
  insert into public.audit_log (actor_id, actor_name, action, target_id, target_name, detail)
  values (auth.uid(), v_actor, 'Verified landlord', p_profile_id, v_name, '');
end $$;

-- Admin rejects an application, suspends an account, or reactivates one.
create or replace function public.set_account_status(p_profile_id uuid, p_status text, p_reason text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  v_target public.profiles;
  v_actor  text;
  v_name   text;
  v_action text;
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  if p_status not in ('active','rejected','suspended') then raise exception 'Invalid status.'; end if;
  if p_profile_id = auth.uid() then raise exception 'You cannot change your own account.'; end if;

  select * into v_target from public.profiles where id = p_profile_id for update;
  if not found then raise exception 'Account not found.'; end if;
  if v_target.role = 'admin' then raise exception 'Admin accounts cannot be changed here.'; end if;
  if p_status = 'rejected' and v_target.status <> 'pending' then
    raise exception 'Only pending applications can be rejected.';
  end if;
  if p_status = 'active' and v_target.status = 'active' then return; end if;

  select full_name into v_actor from public.profiles where id = auth.uid();
  v_name := coalesce(v_target.property_name, v_target.full_name);
  v_action := case p_status
                when 'rejected'  then 'Rejected application'
                when 'suspended' then 'Suspended account'
                else 'Reactivated account' end;

  update public.profiles set status = p_status where id = p_profile_id;
  insert into public.audit_log (actor_id, actor_name, action, target_id, target_name, detail)
  values (auth.uid(), v_actor, v_action, p_profile_id, v_name, coalesce(trim(p_reason), ''));
  insert into public.notifications (recipient_id, channel, body)
  values (p_profile_id, 'Email',
    case p_status
      when 'rejected'  then 'Your landlord application ' || v_name || ' was not approved.'
      when 'suspended' then 'Your BedspaceLink account has been suspended.'
      else 'Your BedspaceLink account has been reactivated.' end
    || case when coalesce(trim(p_reason), '') <> '' then ' Reason: ' || trim(p_reason) else '' end);
end $$;

-- Admin hides a listing from tenants (or brings it back).
create or replace function public.set_room_hidden(p_room uuid, p_hidden boolean, p_reason text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  v_room   public.rooms;
  v_actor  text;
  v_reason text := coalesce(trim(p_reason), '');
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  select * into v_room from public.rooms where id = p_room for update;
  if not found then raise exception 'Room not found.'; end if;
  if v_room.is_hidden = p_hidden then return; end if;

  select full_name into v_actor from public.profiles where id = auth.uid();
  update public.rooms set is_hidden = p_hidden where id = p_room;
  insert into public.audit_log (actor_id, actor_name, action, target_id, target_name, detail)
  values (auth.uid(), v_actor, case when p_hidden then 'Hid listing' else 'Restored listing' end,
          v_room.landlord_id, v_room.name, v_reason);
  insert into public.notifications (recipient_id, channel, body)
  values (v_room.landlord_id, 'Email',
    case when p_hidden
      then 'Your listing ' || v_room.name || ' was hidden from tenants by an admin.'
      else 'Your listing ' || v_room.name || ' is visible to tenants again.' end
    || case when v_reason <> '' then ' Reason: ' || v_reason else '' end);
end $$;

-- Admin removes ALL of a room's photos. Returns the old photo addresses so the files can be deleted.
drop function if exists public.clear_room_photo(uuid, text);
create function public.clear_room_photo(p_room uuid, p_reason text default '')
returns text[] language plpgsql security definer set search_path = public as $$
declare
  v_room   public.rooms;
  v_urls   text[];
  v_actor  text;
  v_reason text := coalesce(trim(p_reason), '');
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  select * into v_room from public.rooms where id = p_room for update;
  if not found then raise exception 'Room not found.'; end if;

  v_urls := v_room.photos;
  if v_room.image <> '' and not (v_room.image = any(v_urls)) then v_urls := v_urls || v_room.image; end if;
  v_urls := v_urls || coalesce((select array_agg(photo) from public.beds where room_id = p_room and photo <> ''), '{}');
  if cardinality(v_urls) = 0 then return '{}'::text[]; end if;

  select full_name into v_actor from public.profiles where id = auth.uid();
  update public.rooms set image = '', photos = '{}' where id = p_room;
  update public.beds set photo = '' where room_id = p_room;
  insert into public.audit_log (actor_id, actor_name, action, target_id, target_name, detail)
  values (auth.uid(), v_actor, 'Removed room photo', v_room.landlord_id, v_room.name, v_reason);
  insert into public.notifications (recipient_id, channel, body)
  values (v_room.landlord_id, 'Email',
    'The photos of ' || v_room.name || ' were removed by an admin. Please upload new ones.'
    || case when v_reason <> '' then ' Reason: ' || v_reason else '' end);
  return v_urls;
end $$;

-- Landlord deletes one of their rooms. Refused while any bed is reserved or occupied.
-- Returns the photo addresses so the files can be removed too.
drop function if exists public.delete_room(uuid);
create function public.delete_room(p_room uuid)
returns text[] language plpgsql security definer set search_path = public as $$
declare
  v_room public.rooms;
  v_urls text[];
begin
  select * into v_room from public.rooms where id = p_room and landlord_id = auth.uid() for update;
  if not found then raise exception 'Room not found.'; end if;
  if exists (select 1 from public.beds where room_id = p_room and status <> 'Available') then
    raise exception 'This room still has reserved or occupied bedspaces. Set them to Available first.';
  end if;
  v_urls := v_room.photos;
  if v_room.image <> '' and not (v_room.image = any(v_urls)) then v_urls := v_urls || v_room.image; end if;
  v_urls := v_urls || coalesce((select array_agg(photo) from public.beds where room_id = p_room and photo <> ''), '{}');
  delete from public.rooms where id = p_room;
  return v_urls;
end $$;

-- Landlord changes how many bedspaces a room has (1-12). New beds are added after the
-- existing ones; only Available beds can be removed. Returns the photo addresses of removed
-- beds so the files can be deleted too.
drop function if exists public.set_room_bed_count(uuid, integer);
create function public.set_room_bed_count(p_room uuid, p_count integer)
returns text[] language plpgsql security definer set search_path = public as $$
declare
  v_n       integer;
  v_i       integer := 0;
  v_removed integer := 0;
  v_urls    text[] := '{}';
begin
  if p_count is null or p_count < 1 or p_count > 12 then raise exception 'Bedspaces must be between 1 and 12.'; end if;
  perform 1 from public.rooms where id = p_room and landlord_id = auth.uid() for update;
  if not found then raise exception 'Room not found.'; end if;

  select count(*) into v_n from public.beds where room_id = p_room;

  if p_count > v_n then
    while v_n < p_count and v_i < 40 loop
      insert into public.beds (room_id, code)
      values (p_room, chr(65 + v_i / 2) || ((v_i % 2) + 1))
      on conflict (room_id, code) do nothing;
      if found then v_n := v_n + 1; end if;
      v_i := v_i + 1;
    end loop;
  elsif p_count < v_n then
    with doomed as (
      select id from public.beds
       where room_id = p_room and status = 'Available'
       order by code desc limit (v_n - p_count)
    ), gone as (
      delete from public.beds where id in (select id from doomed) returning photo
    )
    select count(*), coalesce(array_agg(photo) filter (where photo <> ''), '{}')
      into v_removed, v_urls from gone;
    if v_removed < v_n - p_count then
      raise exception 'Cannot remove that many bedspaces. Free up reserved or occupied beds first.';
    end if;
  end if;
  return v_urls;
end $$;

-- Landlord sets the photo of each bedspace in one of their rooms. `p_photos` maps the bed code
-- to a photo address, e.g. {"A1": "https://...", "A2": ""} (empty = no photo). Beds not listed are
-- left alone. Returns the old photo addresses that were replaced so the files can be deleted.
create or replace function public.set_bed_photos(p_room uuid, p_photos jsonb)
returns text[] language plpgsql security definer set search_path = public as $$
declare
  v_old  text[] := '{}';
  v_bed  record;
  v_new  text;
begin
  perform 1 from public.rooms where id = p_room and landlord_id = auth.uid() for update;
  if not found then raise exception 'Room not found.'; end if;
  if p_photos is null or jsonb_typeof(p_photos) <> 'object' then return v_old; end if;

  for v_bed in select id, code, photo from public.beds where room_id = p_room loop
    if (p_photos -> v_bed.code) is not null then
      v_new := coalesce(p_photos ->> v_bed.code, '');
      if length(v_new) > 600 then raise exception 'Photo address is too long.'; end if;
      if v_new is distinct from v_bed.photo then
        if v_bed.photo <> '' then v_old := v_old || v_bed.photo; end if;
        update public.beds set photo = v_new where id = v_bed.id;
      end if;
    end if;
  end loop;
  return v_old;
end $$;

-- Landlords may edit their rooms, but never change the owner or un-hide a listing an admin hid.
create or replace function public.guard_room_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.landlord_id <> old.landlord_id then
    raise exception 'The owner of a room cannot be changed.';
  end if;
  if new.is_hidden is distinct from old.is_hidden and not public.is_admin() then
    raise exception 'Only an admin can hide or restore a listing.';
  end if;
  return new;
end $$;

drop trigger if exists rooms_guard_update on public.rooms;
create trigger rooms_guard_update before update on public.rooms
  for each row execute function public.guard_room_update();

-- Tell the admins when a landlord lists a new room.
create or replace function public.notify_new_room() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_name text;
begin
  select coalesce(property_name, full_name) into v_name from public.profiles where id = new.landlord_id;
  insert into public.notifications (recipient_id, channel, body)
  select id, 'Email', v_name || ' listed a new room: ' || new.name || '.'
    from public.profiles where role = 'admin';
  return new;
end $$;

drop trigger if exists rooms_notify_admin on public.rooms;
create trigger rooms_notify_admin after insert on public.rooms
  for each row execute function public.notify_new_room();

-- When a landlord has uploaded both documents, tell the admin.
create or replace function public.notify_documents_ready() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_name text;
begin
  if (select count(*) from public.landlord_documents where landlord_id = new.landlord_id) = 2 then
    select coalesce(property_name, full_name) into v_name from public.profiles where id = new.landlord_id;
    insert into public.notifications (recipient_id, channel, body)
    select id, 'Email', v_name || ' uploaded verification documents and is ready for review.'
      from public.profiles where role = 'admin';
  end if;
  return new;
end $$;

drop trigger if exists documents_ready on public.landlord_documents;
create trigger documents_ready after insert on public.landlord_documents
  for each row execute function public.notify_documents_ready();

-- The signed-in tenant's current bedspaces, with the room and landlord contact details.
create or replace function public.my_reservations()
returns table (
  bed_id uuid, bed_code text, bed_status text,
  room_id uuid, room_name text, short_label text, location text, image text,
  rate integer, deposit integer,
  landlord_name text, landlord_mobile text,
  latitude double precision, longitude double precision
)
language sql stable security definer set search_path = public as $$
  select b.id, b.code, b.status,
         r.id, r.name, r.short_label, r.location, r.image,
         r.rate, r.deposit,
         coalesce(p.property_name, p.full_name), p.mobile,
         r.latitude, r.longitude
    from public.bed_assignments a
    join public.beds b     on b.id = a.bed_id
    join public.rooms r    on r.id = b.room_id
    join public.profiles p on p.id = r.landlord_id
   where a.tenant_id = auth.uid()
   order by r.name, b.code;
$$;

-- Admin confirms an account's email address so the person can sign in.
create or replace function public.confirm_email(p_profile_id uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
declare
  v_target public.profiles;
  v_actor  text;
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  select * into v_target from public.profiles where id = p_profile_id for update;
  if not found then raise exception 'Account not found.'; end if;
  if v_target.email_confirmed then return; end if;

  select full_name into v_actor from public.profiles where id = auth.uid();
  update public.profiles set email_confirmed = true where id = p_profile_id;
  -- Keep Supabase's own flag in step, so sign-in works even if "Confirm email" is switched on there.
  update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = p_profile_id;

  insert into public.audit_log (actor_id, actor_name, action, target_id, target_name, detail)
  values (auth.uid(), v_actor, 'Confirmed email', p_profile_id,
          coalesce(v_target.property_name, v_target.full_name), v_target.email);
  insert into public.notifications (recipient_id, channel, body)
  values (p_profile_id, 'Email', 'Your email address was confirmed. You can sign in now.');
end $$;

-- Someone asks for a password reset (works before signing in). The admins are notified and
-- send the link themselves. Does nothing visible for unknown emails, so it reveals nothing.
create or replace function public.request_password_reset(p_email text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_p public.profiles;
begin
  if p_email is null or length(p_email) > 254 then return; end if;
  select * into v_p from public.profiles where email = lower(trim(p_email));
  if not found or v_p.role = 'admin' then return; end if;
  -- One open request per person, so nobody can flood the admin.
  if exists (select 1 from public.password_reset_requests where profile_id = v_p.id and handled_at is null) then
    return;
  end if;

  insert into public.password_reset_requests (profile_id) values (v_p.id);
  insert into public.notifications (recipient_id, channel, body)
  select id, 'Email',
         'Password reset requested by ' || v_p.full_name || ' (' || v_p.email || '). Open Users to send a reset link.'
    from public.profiles where role = 'admin';
end $$;

-- Records that an admin sent someone a password reset link (the email itself is sent by the app).
create or replace function public.log_password_reset_sent(p_profile_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_target public.profiles;
  v_actor  text;
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  select * into v_target from public.profiles where id = p_profile_id;
  if not found then raise exception 'Account not found.'; end if;
  select full_name into v_actor from public.profiles where id = auth.uid();
  update public.password_reset_requests set handled_at = now()
   where profile_id = p_profile_id and handled_at is null;
  insert into public.audit_log (actor_id, actor_name, action, target_id, target_name, detail)
  values (auth.uid(), v_actor, 'Issued password reset link', p_profile_id,
          coalesce(v_target.property_name, v_target.full_name), v_target.email);
end $$;

create or replace function public.mark_notifications_read() returns void
language sql security definer set search_path = public as $$
  update public.notifications set read = true where recipient_id = auth.uid() and not read;
$$;

create or replace function public.send_test_alert() returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (recipient_id, channel, body)
  select auth.uid(), 'SMS', 'System health check: SMS & Email gateway operational.' where auth.uid() is not null;
$$;

-- =====================================================================
-- Permissions
-- =====================================================================

revoke all on function public.reserve_bed(uuid, integer, text, text)   from public;
revoke all on function public.record_payment(text, integer)            from public;
revoke all on function public.cycle_bed_status(uuid)                   from public;
revoke all on function public.generate_monthly_invoices(date)          from public;
revoke all on function public.verify_landlord(uuid)                    from public;
revoke all on function public.set_account_status(uuid, text, text)     from public;
revoke all on function public.set_room_hidden(uuid, boolean, text)     from public;
revoke all on function public.clear_room_photo(uuid, text)             from public;
revoke all on function public.delete_room(uuid)                        from public;
revoke all on function public.set_room_bed_count(uuid, integer)        from public;
revoke all on function public.set_bed_photos(uuid, jsonb)               from public;
revoke all on function public.my_reservations()                        from public;
revoke all on function public.confirm_email(uuid)                      from public;
revoke all on function public.request_password_reset(text)             from public;
revoke all on function public.log_password_reset_sent(uuid)            from public;
revoke all on function public.mark_notifications_read()                from public;
revoke all on function public.send_test_alert()                        from public;
grant execute on function public.reserve_bed(uuid, integer, text, text) to authenticated;
grant execute on function public.record_payment(text, integer)          to authenticated;
grant execute on function public.cycle_bed_status(uuid)                 to authenticated;
grant execute on function public.generate_monthly_invoices(date)        to authenticated;
grant execute on function public.verify_landlord(uuid)                  to authenticated;
grant execute on function public.set_account_status(uuid, text, text)   to authenticated;
grant execute on function public.set_room_hidden(uuid, boolean, text)   to authenticated;
grant execute on function public.clear_room_photo(uuid, text)           to authenticated;
grant execute on function public.delete_room(uuid)                      to authenticated;
grant execute on function public.set_room_bed_count(uuid, integer)      to authenticated;
grant execute on function public.set_bed_photos(uuid, jsonb)             to authenticated;
grant execute on function public.my_reservations()                      to authenticated;
grant execute on function public.confirm_email(uuid)                    to authenticated;
grant execute on function public.request_password_reset(text)           to anon, authenticated;
grant execute on function public.log_password_reset_sent(uuid)          to authenticated;
grant execute on function public.mark_notifications_read()              to authenticated;
grant execute on function public.send_test_alert()                      to authenticated;
grant execute on function public.has_admin()                            to anon, authenticated;

-- Live updates (Realtime respects the policies above).
do $$
declare t text;
begin
  foreach t in array array['rooms','beds','bed_assignments','invoices','receipts','notifications','profiles','audit_log','landlord_documents','password_reset_requests'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- Make the API pick up new columns and functions straight away.
notify pgrst, 'reload schema';
