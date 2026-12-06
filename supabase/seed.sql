-- OPTIONAL sample room so the Finder isn't empty while you test.
-- 1) Sign up a landlord, then verify them from the Admin screen.
-- 2) Replace the email below with that landlord's email and run this file.
do $$
declare
  v_landlord uuid := (select id from public.profiles where email = 'landlord@example.com' and role = 'landlord');
  v_room uuid;
begin
  if v_landlord is null then raise exception 'Landlord not found - edit the email in seed.sql'; end if;
  insert into public.rooms (landlord_id, name, short_label, location, policy, rate, deposit, base_match, tags, amenities, image)
  values (v_landlord, 'Katipunan Female Dorm - Room 2', 'KAT-2', 'Katipunan Ave, Quezon City', 'Female-only',
          3500, 3500, 88, array['quiet','nonsmoking'], 'Wi-Fi, aircon, shared kitchen', '/rooms/katipunan.jpg')
  returning id into v_room;
  insert into public.beds (room_id, code) values (v_room, 'A1'), (v_room, 'A2'), (v_room, 'B1'), (v_room, 'B2');
end $$;

-- Already seeded a room with no photo? Run this once to give it one:
-- update public.rooms set image = '/rooms/katipunan.jpg' where image = '';
-- Photos available: /rooms/katipunan.jpg, /rooms/sampaloc.jpg, /rooms/taft.jpg
