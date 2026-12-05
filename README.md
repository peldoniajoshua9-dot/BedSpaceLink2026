# BedspaceLink

Bedspace finder, landlord occupancy/billing console and admin verification monitor.
React 19 + Vite + Tailwind v4, backed by **Supabase** (Auth, Postgres, Realtime).

## Setup

1. Create a project at https://supabase.com.
2. In **SQL Editor**, run `supabase/schema.sql` (tables, row-level security, server functions).
3. Run `supabase/room_photos.sql` too (photo table, `room-photos` storage bucket and policies).
4. In **Authentication > Providers > Email**, turn off "Confirm email" while developing
   (or keep it on and confirm via the email link before signing in).
5. Copy `.env.example` to `.env` and fill in your project URL and anon key
   (**Project Settings > API**).
6. `npm install` then `npm run dev` (http://localhost:3000).

## First run

1. Open the app > **Create account** > role **Admin** (only one admin can ever exist).
2. Register a landlord, then sign in as admin and verify them on the Admin screen.
3. Optional: edit the email in `supabase/seed.sql` and run it to add a sample room with beds.
4. Register a tenant and reserve a bed.

## Admin dashboard

Sections: **Overview** (users, pending verifications, bed occupancy, collected vs outstanding),
**Verification** (verify, reject or re-approve landlords), **Users** (search, filter, suspend/reactivate),
**Properties** (occupancy per room), **Billing** (all invoices, overdue flagged), **Activity**
(admin audit trail and your SMS/Email log). Every account decision is written to `audit_log`
and the affected user is notified. Suspended or rejected users cannot sign in, and a suspended
landlord's rooms are hidden from tenants.

If you set up the database earlier, **re-run `supabase/schema.sql`** to add the audit log and the
`set_account_status` function (it is safe to re-run).

## Rooms, photos and bedspaces (landlords)

The landlord console has a **My Rooms & Photos** section: add a room (with photos and a bed count), edit its
details, upload/delete photos and choose the cover, add/remove bedspaces, and delete a room (blocked while any
bedspace is reserved or occupied). Photos are resized in the browser (max 1600px) and stored in the public
`room-photos` bucket under `<landlord id>/<room id>/`; tenants see them as a gallery on each listing.

## How it works

- `src/lib/supabase.ts` - client. `src/context/AuthContext.tsx` - sign in / sign up / roles.
- `src/context/BedspaceContext.tsx` - loads data and calls the server functions; refreshes live via Realtime.
- Clients can only **read** tables (limited by row-level security). All changes go through
  server functions in `schema.sql`: `reserve_bed` (locks the bed, so no double booking),
  `record_payment`, `cycle_bed_status`, `generate_monthly_invoices`, `verify_landlord`.
- Tenants see bed availability but never other tenants' names (`bed_assignments` is separate and restricted).

## Not done yet

- Notifications are stored and shown in-app only; real SMS/email needs a provider (e.g. Semaphore/Twilio) called from a Supabase Edge Function.
- Payments are recorded manually; there is no GCash/Maya gateway.
