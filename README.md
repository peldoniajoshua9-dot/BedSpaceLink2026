# BedspaceLink

Bedspace finder, landlord occupancy/billing console and admin verification monitor.
React 19 + Vite + Tailwind v4, backed by **Supabase** (Auth, Postgres, Realtime).

## Setup

1. Create a project at https://supabase.com.
2. In **SQL Editor** > New query, paste and run `supabase/1_schema.sql` (tables, security rules, server functions), then `supabase/2_storage.sql` (room photo storage). Both are safe to re-run.
   **Upgrading an existing project?** Re-run `1_schema.sql` to add multi-photo galleries (it adds `rooms.photos` and `beds.photo`,
   turns each room's current photo into a one-photo gallery, and updates `clear_room_photo` / `delete_room`).
3. In **Authentication > Providers > Email**, turn off "Confirm email" while developing
   (or keep it on and confirm via the email link before signing in).
4. Copy `.env.example` to `.env` and fill in your project URL and anon key
   (**Project Settings > API**).
5. `npm install` then `npm run dev` (http://localhost:3000).

## First run

1. Open the app > **Create account** > role **Admin** (only one admin can ever exist).
2. Register a landlord, then sign in as admin and verify them on the Admin screen.
3. Sign in as the landlord and use **My rooms > Add room** to list a room with up to 8 photos (the first is the cover) and one photo per bedspace. (`supabase/3_seed_optional.sql` adds a sample room if you want one.)
4. Register a tenant and reserve a bed.

## Admin dashboard

Sections: **Overview** (users, pending verifications, bed occupancy, collected vs outstanding),
**Verification** (verify, reject or re-approve landlords), **Users** (search, filter, suspend/reactivate),
**Properties** (occupancy per room), **Billing** (all invoices, overdue flagged), **Activity**
(admin audit trail and your SMS/Email log). Every account decision is written to `audit_log`
and the affected user is notified. Suspended or rejected users cannot sign in, and a suspended
landlord's rooms are hidden from tenants.

If you set up the database earlier, **re-run `supabase/1_schema.sql`** to add the audit log and the
`set_account_status` function (it is safe to re-run).

## How it works

- `src/lib/supabase.ts` - client. `src/context/AuthContext.tsx` - sign in / sign up / roles.
- `src/context/BedspaceContext.tsx` - loads data and calls the server functions; refreshes live via Realtime.
- Clients can only **read** tables (limited by row-level security). All changes go through
  server functions in `1_schema.sql`: `reserve_bed` (locks the bed, so no double booking),
  `record_payment`, `cycle_bed_status`, `generate_monthly_invoices`, `verify_landlord`.
- Tenants see bed availability but never other tenants' names (`bed_assignments` is separate and restricted).

## Not done yet

- Notifications are stored and shown in-app only; real SMS/email needs a provider (e.g. Semaphore/Twilio) called from a Supabase Edge Function.
- Payments are recorded manually; there is no GCash/Maya gateway.
