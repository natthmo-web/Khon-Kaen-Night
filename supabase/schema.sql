-- ============================================================================
-- Khon Kaen Night — SCHEMA SNAPSHOT of the hosted Supabase project
-- Project: "Khon Kaen Night"  ref: xhmlirjwkndvtvjgkwbe  region: ap-south-1 (Mumbai)
-- Taken: 2026-12-28 by read-only introspection (pg_catalog / pg_policies / pg_get_functiondef)
--
-- THIS IS NOT THE MIGRATION SOURCE. The real migration files (0001..0006,
-- all_0001_to_0006.sql) live in the GitHub repo natthmo-web/Khon-Kaen-Night.
-- Use this file to UNDERSTAND the live database, or to diff against the repo.
-- It is ordered for reading, not guaranteed to replay cleanly on an empty DB
-- (e.g. extensions, auth.users trigger and storage buckets are described, not recreated).
--
-- Applied migrations (supabase_migrations):
--   20261114234120  0001_core_schema
--   20261123020840  0002_review_fixes
--   20261123020849  0003_storage
--   20261123020856  0004_favorites_reviews
--   20261123020908  0005_venue_trials
--   20261123020947  0006_chat_security_realtime_hold
-- Extension seen in use: pg_trgm (gin_trgm_ops indexes), btree_gist (exclusion constraint).
-- ============================================================================


-- ============================================================================
-- 1) TABLES  (all have RLS enabled)
-- ============================================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  role text not null default 'customer'
    check (role in ('customer','venue_owner','venue_staff','admin')),
  preferred_language text not null default 'th' check (preferred_language in ('th','en')),
  account_status text not null default 'active' check (account_status in ('active','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name_th text,
  name_en text,
  slug text not null unique,
  description_th text,
  description_en text,
  category text not null
    check (category in ('pub','bar','nightclub','lounge','live_music','restaurant','entertainment')),
  address text,
  district text,
  province text not null default 'Khon Kaen',
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  phone text,
  cover_image_url text,
  status text not null default 'pending_review'
    check (status in ('draft','pending_review','approved','rejected','suspended')),
  opening_hours jsonb,              -- {"mon":[{"open":"18:00","close":"02:00"}], ... "sun":[...]}  (see venue_is_open)
  price_level smallint check (price_level between 1 and 4),
  facilities text[] not null default '{}',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  maps_url text,
  open_time text,
  close_time text,
  music_hours text,
  line_id text,
  plan text not null default 'trial' check (plan in ('trial','active','expired')),
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  check (coalesce(name_th,'') <> '' or coalesce(name_en,'') <> '')
);

create table public.venue_members (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner','manager','staff')),
  created_at timestamptz not null default now(),
  unique (venue_id, user_id)
);

create table public.floor_plans (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  name text not null,
  canvas_width numeric not null default 1000 check (canvas_width > 0),
  canvas_height numeric not null default 800 check (canvas_height > 0),
  background_image_url text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.venue_tables (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  floor_plan_id uuid references public.floor_plans(id) on delete set null,
  table_number text not null,
  name text,
  capacity smallint not null check (capacity > 0),
  table_type text not null default 'standard'
    check (table_type in ('standard','vip','sofa','private_room','outdoor')),
  position_x numeric not null default 0 check (position_x >= 0),
  position_y numeric not null default 0 check (position_y >= 0),
  width numeric not null default 80 check (width > 0),
  height numeric not null default 80 check (height > 0),
  rotation numeric not null default 0,
  shape text not null default 'rect' check (shape in ('rect','round','oval')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (venue_id, table_number)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_reference text not null unique,            -- 'KKN-' || 8 hex chars, set by create_booking_request
  customer_id uuid not null references public.profiles(id) on delete restrict,
  venue_id uuid not null references public.venues(id) on delete restrict,
  table_id uuid not null references public.venue_tables(id) on delete restrict,
  booking_date date not null,                        -- (starts_at at time zone 'Asia/Bangkok')::date
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  guest_count smallint not null check (guest_count > 0),
  customer_name text not null,
  customer_phone text not null,
  customer_note text,
  status text not null default 'pending'
    check (status in ('pending','confirmed','rejected','cancelled','expired','completed')),
  venue_note text,
  rejection_reason text,
  hold_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (status <> 'pending' or hold_expires_at is not null),
  check (status <> 'rejected' or coalesce(trim(both from rejection_reason), '') <> ''),
  -- no double booking of a table while a request is pending/confirmed:
  exclude using gist (table_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
    where (status = any (array['pending','confirmed']))
);

create table public.booking_status_history (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references public.profiles(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,               -- i18n KEY, e.g. 'notif.booking_confirmed.title' (client translates)
  body text not null,                -- i18n KEY, e.g. 'notif.booking_confirmed.body'
  type text not null,                -- e.g. booking_requested, booking_confirmed, booking_expired, venue_approved ...
  related_booking_id uuid references public.bookings(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.venue_messages (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,   -- the sender
  sender_role text not null check (sender_role in ('customer','venue')),
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  customer_id uuid not null references auth.users(id) on delete cascade,  -- THREAD OWNER (one thread per customer per venue)
  check (sender_role <> 'customer' or customer_id = user_id)
);

create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, venue_id)
);

create table public.venue_reviews (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text,
  created_at timestamptz not null default now(),
  unique (venue_id, user_id)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  title_th text,
  title_en text,
  description_th text,
  description_en text,
  cover_image_url text,
  start_at timestamptz not null,
  end_at timestamptz,
  status text not null default 'draft' check (status in ('draft','published','cancelled','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coalesce(title_th,'') <> '' or coalesce(title_en,'') <> ''),
  check (end_at is null or end_at > start_at)
);

create table public.platform_settings (
  key text primary key,
  value jsonb not null               -- live: pending_hold_minutes = 60
);

create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);


-- ============================================================================
-- 2) INDEXES (non-primary-key)
-- ============================================================================
create index bookings_pending_hold_idx on public.bookings (hold_expires_at) where status = 'pending';
create index bookings_venue_idx        on public.bookings (venue_id, status, starts_at);
create index bookings_customer_idx     on public.bookings (customer_id, starts_at desc);
create index no_overlapping_active_bookings on public.bookings
  using gist (table_id, tstzrange(starts_at, ends_at, '[)')) where status = any (array['pending','confirmed']);
create index notifications_user_idx    on public.notifications (user_id, created_at desc);
create index venue_messages_thread_idx   on public.venue_messages (venue_id, customer_id, created_at);
create index idx_venue_messages_venue    on public.venue_messages (venue_id, created_at);   -- legacy, overlaps the thread index
create index venue_messages_customer_idx on public.venue_messages (customer_id, created_at);
create index venues_name_en_trgm on public.venues using gin (name_en gin_trgm_ops);
create index venues_name_th_trgm on public.venues using gin (name_th gin_trgm_ops);
create index venues_status_idx   on public.venues (status);


-- ============================================================================
-- 3) REALTIME + STORAGE
-- ============================================================================
-- publication supabase_realtime includes: public.bookings, public.notifications, public.venue_messages

-- Storage buckets (all public-read; 2 MB avatars, 5 MB others; jpeg/png/webp only):
--   avatars, event-images, floor-plans, venue-covers, venue-images
-- Object path convention: <venue_id>/<file> for venue buckets, <user_id>/<file> for avatars.

create policy "assets public read" on storage.objects for select to public
  using (bucket_id = any (array['venue-images','venue-covers','event-images','floor-plans','avatars']));
create policy "avatars insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "venue assets insert" on storage.objects for insert to authenticated
  with check (bucket_id = any (array['venue-images','venue-covers','event-images','floor-plans'])
    and is_venue_member(try_uuid((storage.foldername(name))[1]), array['owner','manager']));
create policy "venue assets update" on storage.objects for update to authenticated
  using (bucket_id = any (array['venue-images','venue-covers','event-images','floor-plans'])
    and is_venue_member(try_uuid((storage.foldername(name))[1]), array['owner','manager']))
  with check (bucket_id = any (array['venue-images','venue-covers','event-images','floor-plans'])
    and is_venue_member(try_uuid((storage.foldername(name))[1]), array['owner','manager']));
create policy "venue assets delete" on storage.objects for delete to authenticated
  using (bucket_id = any (array['venue-images','venue-covers','event-images','floor-plans'])
    and is_venue_member(try_uuid((storage.foldername(name))[1]), array['owner','manager']));


-- ============================================================================
-- 4) FUNCTIONS (public schema) — verbatim from pg_get_functiondef
-- Client-callable (RPC): admin_* (authenticated), cancel_booking, create_booking_request,
--   get_available_tables, update_booking_status.  Not executable by clients:
--   expire_overdue_bookings, notify_venue_members, venue_is_open.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO ''
AS $function$
begin new.updated_at := now(); return new; end $function$;

CREATE OR REPLACE FUNCTION public.try_uuid(p text)
 RETURNS uuid LANGUAGE plpgsql IMMUTABLE SET search_path TO ''
AS $function$
begin return p::uuid; exception when others then return null; end $function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
begin
  insert into public.profiles(id, full_name, preferred_language)
  values (new.id, new.raw_user_meta_data ->> 'full_name',
          case when new.raw_user_meta_data ->> 'preferred_language' = 'en' then 'en' else 'th' end);
  return new;
end $function$;
-- (the trigger on auth.users that calls handle_new_user is not part of the public-schema inspection)

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin' and account_status = 'active') $function$;

CREATE OR REPLACE FUNCTION public.is_venue_member(p_venue_id uuid, p_roles text[] DEFAULT ARRAY['owner'::text, 'manager'::text, 'staff'::text])
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select exists (select 1 from public.venue_members
    where venue_id = p_venue_id and user_id = (select auth.uid()) and role = any(p_roles)) $function$;

-- LEGACY (from the old web prototype). Not used by the migrations 0001-0006 policies.
CREATE OR REPLACE FUNCTION public.is_venue_staff(p_venue_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.venues v WHERE v.id = p_venue_id AND v.created_by = auth.uid())
  OR EXISTS (SELECT 1 FROM public.venue_members m WHERE m.venue_id = p_venue_id AND m.user_id = auth.uid());
$function$;

CREATE OR REPLACE FUNCTION public.venue_is_public(p_venue_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select exists (select 1 from public.venues where id = p_venue_id and status = 'approved') $function$;

CREATE OR REPLACE FUNCTION public.venue_is_open(p_hours jsonb, p_start timestamp with time zone, p_end timestamp with time zone)
 RETURNS boolean LANGUAGE plpgsql STABLE SET search_path TO ''
AS $function$
declare
  v_s timestamp := p_start at time zone 'Asia/Bangkok';
  v_e timestamp := p_end at time zone 'Asia/Bangkok';
  d date; k text; w jsonb; o timestamp; c timestamp;
begin
  if p_hours is null or p_hours = '{}'::jsonb then return true; end if;
  foreach d in array array[v_s::date - 1, v_s::date] loop
    k := (array['sun','mon','tue','wed','thu','fri','sat'])[extract(dow from d)::int + 1];
    for w in select value from jsonb_array_elements(coalesce(p_hours -> k, '[]'::jsonb)) loop
      o := d + (w ->> 'open')::time;
      c := d + (w ->> 'close')::time;
      if c <= o then c := c + interval '1 day'; end if;
      if v_s >= o and v_e <= c then return true; end if;
    end loop;
  end loop;
  return false;
end $function$;

CREATE OR REPLACE FUNCTION public.add_venue_creator_as_owner()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
begin
  if new.created_by is not null then
    insert into public.venue_members(venue_id, user_id, role) values (new.id, new.created_by, 'owner') on conflict do nothing;
  end if;
  return new;
end $function$;

-- DUPLICATE of add_venue_creator_as_owner (legacy prototype). Both triggers fire on venues insert.
CREATE OR REPLACE FUNCTION public.after_venue_insert()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.created_by IS NOT NULL THEN
    INSERT INTO public.venue_members (venue_id, user_id, role)
    VALUES (NEW.id, NEW.created_by, 'owner')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.apply_venue_trial()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
begin
  if new.status = 'approved'
     and new.trial_started_at is null
     and new.plan is distinct from 'active'
     and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    new.plan := 'trial';
    new.trial_started_at := now();
    new.trial_ends_at := now() + interval '14 days';
  end if;
  if new.plan = 'trial' and new.trial_ends_at is not null and new.trial_ends_at <= now() then
    new.plan := 'expired';
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.block_booking_when_trial_expired()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare
  v_plan text;
  v_ends timestamptz;
begin
  select plan, trial_ends_at into v_plan, v_ends
  from public.venues where id = new.venue_id;
  if v_plan = 'trial' and v_ends is not null and v_ends <= now() then
    update public.venues set plan = 'expired' where id = new.venue_id and plan = 'trial';
    v_plan := 'expired';
  end if;
  if v_plan = 'expired' then
    raise exception 'trial_expired';
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.venue_messages_set_thread_owner()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO ''
AS $function$
begin
  if new.sender_role = 'customer' and new.customer_id is null then new.customer_id := new.user_id; end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.notify_venue_members(p_venue_id uuid, p_type text, p_booking_id uuid)
 RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $function$
  insert into public.notifications(user_id, title, body, type, related_booking_id)
  select user_id, 'notif.' || p_type || '.title', 'notif.' || p_type || '.body', p_type, p_booking_id
  from public.venue_members where venue_id = p_venue_id $function$;

CREATE OR REPLACE FUNCTION public.expire_overdue_bookings()
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare n int;
begin
  with u as (
    update public.bookings set status = 'expired'
    where status = 'pending' and hold_expires_at <= now() returning id, customer_id),
  h as (
    insert into public.booking_status_history(booking_id, old_status, new_status, note)
    select id, 'pending', 'expired', 'hold_expired' from u returning 1),
  nt as (
    insert into public.notifications(user_id, title, body, type, related_booking_id)
    select customer_id, 'notif.booking_expired.title', 'notif.booking_expired.body', 'booking_expired', id from u returning 1)
  select count(*) into n from u;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.get_available_tables(p_venue_id uuid, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone, p_guest_count integer)
 RETURNS SETOF venue_tables LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at or p_guest_count is null or p_guest_count < 1 then
    raise exception 'invalid_interval'; end if;
  if not public.venue_is_public(p_venue_id) then raise exception 'venue_not_available'; end if;
  return query
    select t.* from public.venue_tables t
    where t.venue_id = p_venue_id and t.is_active and t.capacity >= p_guest_count
      and not exists (
        select 1 from public.bookings b
        where b.table_id = t.id
          and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_starts_at, p_ends_at, '[)')
          and (b.status = 'confirmed' or (b.status = 'pending' and b.hold_expires_at > now())))
    order by t.table_number;
end $function$;

CREATE OR REPLACE FUNCTION public.create_booking_request(p_table_id uuid, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone, p_guest_count integer, p_customer_name text, p_customer_phone text, p_customer_note text DEFAULT NULL::text)
 RETURNS bookings LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_table public.venue_tables; v_venue public.venues; v_row public.bookings; v_hold int;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and account_status = 'active') then
    raise exception 'account_inactive' using errcode = '42501'; end if;
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at
     or p_ends_at - p_starts_at > interval '12 hours' or p_starts_at <= now() then
    raise exception 'invalid_interval'; end if;
  if coalesce(trim(p_customer_name), '') = '' or coalesce(trim(p_customer_phone), '') = '' then
    raise exception 'invalid_contact'; end if;

  select * into v_table from public.venue_tables where id = p_table_id and is_active;
  if not found then raise exception 'table_not_found'; end if;
  select * into v_venue from public.venues where id = v_table.venue_id and status = 'approved';
  if not found then raise exception 'venue_not_available'; end if;
  if p_guest_count is null or p_guest_count < 1 or p_guest_count > v_table.capacity then
    raise exception 'guest_count_exceeds_capacity'; end if;
  if not public.venue_is_open(v_venue.opening_hours, p_starts_at, p_ends_at) then
    raise exception 'venue_closed'; end if;

  perform public.expire_overdue_bookings();
  select (value #>> '{}')::int into v_hold from public.platform_settings where key = 'pending_hold_minutes';
  v_hold := coalesce(v_hold, 15);

  begin
    insert into public.bookings(booking_reference, customer_id, venue_id, table_id, booking_date, starts_at, ends_at,
      guest_count, customer_name, customer_phone, customer_note, status, hold_expires_at)
    values ('KKN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)), v_uid, v_venue.id, v_table.id,
      (p_starts_at at time zone 'Asia/Bangkok')::date, p_starts_at, p_ends_at, p_guest_count,
      trim(p_customer_name), trim(p_customer_phone), p_customer_note, 'pending', now() + make_interval(mins => v_hold))
    returning * into v_row;
  exception when exclusion_violation then
    raise exception 'table_unavailable' using errcode = '23P01';
  end;

  insert into public.booking_status_history(booking_id, old_status, new_status, changed_by)
  values (v_row.id, null, 'pending', v_uid);
  perform public.notify_venue_members(v_venue.id, 'booking_requested', v_row.id);
  return v_row;
end $function$;

CREATE OR REPLACE FUNCTION public.cancel_booking(p_booking_id uuid, p_reason text DEFAULT NULL::text)
 RETURNS bookings LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare v_uid uuid := auth.uid(); v_b public.bookings; v_old text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_b from public.bookings where id = p_booking_id and customer_id = v_uid for update;
  if not found then raise exception 'booking_not_found'; end if;
  if v_b.status not in ('pending','confirmed') then raise exception 'not_cancellable'; end if;
  if v_b.status = 'confirmed' and v_b.starts_at < now() + interval '2 hours' then
    raise exception 'cancellation_window_closed'; end if;
  v_old := v_b.status;
  update public.bookings set status = 'cancelled', hold_expires_at = null where id = p_booking_id returning * into v_b;
  insert into public.booking_status_history(booking_id, old_status, new_status, changed_by, note)
  values (v_b.id, v_old, 'cancelled', v_uid, p_reason);
  perform public.notify_venue_members(v_b.venue_id, 'booking_cancelled', v_b.id);
  return v_b;
end $function$;

CREATE OR REPLACE FUNCTION public.update_booking_status(p_booking_id uuid, p_new_status text, p_note text DEFAULT NULL::text, p_rejection_reason text DEFAULT NULL::text)
 RETURNS bookings LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid(); v_b public.bookings; v_old text; v_member boolean; v_admin boolean;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'booking_not_found'; end if;
  v_member := public.is_venue_member(v_b.venue_id);
  v_admin := public.is_admin();
  if not (v_member or v_admin) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not ((v_b.status = 'pending' and p_new_status in ('confirmed','rejected'))
       or (v_b.status = 'confirmed' and p_new_status in ('completed','cancelled'))) then
    raise exception 'invalid_status_transition'; end if;
  if v_b.status = 'pending' and v_b.hold_expires_at <= now() then raise exception 'booking_expired'; end if;
  if p_new_status = 'rejected' and coalesce(trim(p_rejection_reason), '') = '' then
    raise exception 'rejection_reason_required'; end if;
  if v_admin and not v_member and coalesce(trim(p_note), '') = '' then raise exception 'admin_reason_required'; end if;

  v_old := v_b.status;
  update public.bookings set status = p_new_status, hold_expires_at = null,
    venue_note = coalesce(p_note, venue_note),
    rejection_reason = case when p_new_status = 'rejected' then trim(p_rejection_reason) else rejection_reason end
  where id = p_booking_id returning * into v_b;

  insert into public.booking_status_history(booking_id, old_status, new_status, changed_by, note)
  values (v_b.id, v_old, p_new_status, v_uid, p_note);
  if v_admin and not v_member then
    insert into public.admin_audit_log(admin_id, action, target_type, target_id, reason, metadata)
    values (v_uid, 'booking_status_change', 'booking', v_b.id, p_note, jsonb_build_object('from', v_old, 'to', p_new_status));
  end if;
  insert into public.notifications(user_id, title, body, type, related_booking_id)
  values (v_b.customer_id, 'notif.booking_' || p_new_status || '.title', 'notif.booking_' || p_new_status || '.body',
          'booking_' || p_new_status, v_b.id);
  return v_b;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_set_venue_status(p_venue_id uuid, p_status text, p_reason text DEFAULT NULL::text)
 RETURNS venues LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare v_uid uuid := auth.uid(); v_v public.venues; v_old text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('approved','rejected','suspended') then raise exception 'invalid_status_transition'; end if;
  if p_status in ('rejected','suspended') and coalesce(trim(p_reason), '') = '' then raise exception 'admin_reason_required'; end if;
  select status into v_old from public.venues where id = p_venue_id for update;
  if not found then raise exception 'venue_not_found'; end if;
  update public.venues set status = p_status where id = p_venue_id returning * into v_v;
  if p_status = 'approved' and v_v.created_by is not null then
    update public.profiles set role = 'venue_owner' where id = v_v.created_by and role = 'customer';
  end if;
  insert into public.admin_audit_log(admin_id, action, target_type, target_id, reason, metadata)
  values (v_uid, 'venue_' || p_status, 'venue', p_venue_id, p_reason, jsonb_build_object('from', v_old, 'to', p_status));
  if v_v.created_by is not null then
    insert into public.notifications(user_id, title, body, type)
    values (v_v.created_by, 'notif.venue_' || p_status || '.title', 'notif.venue_' || p_status || '.body', 'venue_' || p_status);
  end if;
  return v_v;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_set_account_status(p_user_id uuid, p_status text, p_reason text)
 RETURNS profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare v_p public.profiles; v_old text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('active','suspended') or p_user_id = auth.uid() then raise exception 'invalid_status_transition'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'admin_reason_required'; end if;
  select account_status into v_old from public.profiles where id = p_user_id for update;
  if not found then raise exception 'user_not_found'; end if;
  update public.profiles set account_status = p_status where id = p_user_id returning * into v_p;
  insert into public.admin_audit_log(admin_id, action, target_type, target_id, reason, metadata)
  values (auth.uid(), 'account_' || p_status, 'user', p_user_id, p_reason, jsonb_build_object('from', v_old, 'to', p_status));
  return v_p;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_extend_venue_trial(p_venue_id uuid, p_days integer DEFAULT 14)
 RETURNS venues LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare
  v public.venues;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days is null or p_days < 1 or p_days > 365 then raise exception 'invalid_interval'; end if;
  update public.venues
  set plan = 'trial',
      trial_started_at = coalesce(trial_started_at, now()),
      trial_ends_at = greatest(coalesce(trial_ends_at, now()), now()) + make_interval(days => p_days)
  where id = p_venue_id
  returning * into v;
  if not found then raise exception 'venue_not_found'; end if;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, metadata)
  values (auth.uid(), 'venue_trial_extended', 'venue', p_venue_id, jsonb_build_object('days', p_days, 'trial_ends_at', v.trial_ends_at));
  return v;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_end_venue_trial(p_venue_id uuid)
 RETURNS venues LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare
  v public.venues;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.venues
  set plan = 'expired',
      trial_ends_at = least(coalesce(trial_ends_at, now()), now())
  where id = p_venue_id
  returning * into v;
  if not found then raise exception 'venue_not_found'; end if;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, metadata)
  values (auth.uid(), 'venue_trial_ended', 'venue', p_venue_id, '{}'::jsonb);
  return v;
end;
$function$;


-- ============================================================================
-- 5) TRIGGERS
-- ============================================================================
create trigger set_updated_at before update on public.bookings     for each row execute function set_updated_at();
create trigger set_updated_at before update on public.events       for each row execute function set_updated_at();
create trigger set_updated_at before update on public.floor_plans  for each row execute function set_updated_at();
create trigger set_updated_at before update on public.profiles     for each row execute function set_updated_at();
create trigger set_updated_at before update on public.venue_tables for each row execute function set_updated_at();
create trigger set_updated_at before update on public.venues       for each row execute function set_updated_at();
create trigger bookings_block_expired_trial before insert on public.bookings for each row execute function block_booking_when_trial_expired();
create trigger venue_messages_thread_owner_trg before insert on public.venue_messages for each row execute function venue_messages_set_thread_owner();
create trigger venue_creator_owner   after insert on public.venues for each row execute function add_venue_creator_as_owner();
create trigger trg_after_venue_insert after insert on public.venues for each row execute function after_venue_insert();   -- duplicate of the line above
create trigger venues_apply_trial before insert or update on public.venues for each row execute function apply_venue_trial();


-- ============================================================================
-- 6) RLS POLICIES (public schema) — live state, including LEGACY ones marked [LEGACY]
-- See SECURITY_REVIEW.md: several [LEGACY] policies are far more permissive than the 0001-0006 intent.
-- ============================================================================

-- admin_audit_log
create policy audit_select on public.admin_audit_log for select to authenticated using (is_admin());

-- booking_status_history
create policy history_select on public.booking_status_history for select to authenticated
  using (exists (select 1 from bookings b where b.id = booking_status_history.booking_id));

-- bookings  (no INSERT/UPDATE/DELETE policy: writes only via RPC)
create policy bookings_select on public.bookings for select to authenticated
  using (customer_id = (select auth.uid()) or is_venue_member(venue_id) or is_admin());

-- events
create policy events_select on public.events for select to public
  using ((status = 'published' and venue_is_public(venue_id)) or is_venue_member(venue_id) or is_admin());
create policy events_write on public.events for all to authenticated
  using (is_venue_member(venue_id, array['owner','manager'])) with check (is_venue_member(venue_id, array['owner','manager']));
create policy events_admin_write on public.events for all to authenticated
  using (is_admin()) with check (is_admin());

-- favorites
create policy favorites_own on public.favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- floor_plans
create policy plans_select on public.floor_plans for select to public
  using ((is_published and venue_is_public(venue_id)) or is_venue_member(venue_id) or is_admin());
create policy plans_write on public.floor_plans for all to authenticated
  using (is_venue_member(venue_id, array['owner','manager'])) with check (is_venue_member(venue_id, array['owner','manager']));

-- notifications (no INSERT policy: created by SECURITY DEFINER functions only)
create policy notifications_select on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- profiles
create policy profiles_select on public.profiles for select to public using (id = (select auth.uid()) or is_admin());
create policy profiles_update_own on public.profiles for update to public
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- venue_members
create policy members_select on public.venue_members for select to authenticated
  using (user_id = (select auth.uid()) or is_venue_member(venue_id, array['owner']) or is_admin());
create policy members_insert on public.venue_members for insert to authenticated
  with check (is_venue_member(venue_id, array['owner']) or is_admin());
create policy members_delete on public.venue_members for delete to authenticated
  using (is_venue_member(venue_id, array['owner']) or is_admin());
create policy "Read own memberships" on public.venue_members for select to authenticated using (user_id = auth.uid());   -- [LEGACY] harmless duplicate
create policy "Insert self as owner" on public.venue_members for insert to authenticated with check (user_id = auth.uid()); -- [LEGACY] !!! see SECURITY_REVIEW #1

-- venue_messages  (thread = venue_id + customer_id)
create policy venue_messages_select on public.venue_messages for select to authenticated
  using (customer_id = (select auth.uid()) or is_venue_member(venue_id) or is_admin());
create policy venue_messages_insert_customer on public.venue_messages for insert to authenticated
  with check (sender_role = 'customer' and user_id = (select auth.uid()) and customer_id = (select auth.uid()) and venue_is_public(venue_id));
create policy venue_messages_insert_staff on public.venue_messages for insert to authenticated
  with check (sender_role = 'venue' and user_id = (select auth.uid()) and is_venue_member(venue_id));
-- NOTE: staff replies MUST set customer_id (NOT NULL) to the customer who owns the thread.

-- venue_reviews
create policy reviews_select on public.venue_reviews for select to public
  using (venue_is_public(venue_id) or is_venue_member(venue_id) or is_admin());
create policy reviews_insert on public.venue_reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and venue_is_public(venue_id));

-- venue_tables
create policy tables_select_public on public.venue_tables for select to public
  using (is_active and venue_is_public(venue_id)
         and exists (select 1 from floor_plans f where f.id = venue_tables.floor_plan_id and f.is_published));
create policy tables_select_members on public.venue_tables for select to authenticated
  using (is_venue_member(venue_id) or is_admin());
create policy tables_write on public.venue_tables for all to authenticated
  using (is_venue_member(venue_id, array['owner','manager'])) with check (is_venue_member(venue_id, array['owner','manager']));
create policy "Public read active tables" on public.venue_tables for select to anon, authenticated
  using (is_active is distinct from false);                                                    -- [LEGACY] bypasses published/approved checks
create policy "Members manage tables" on public.venue_tables for all to authenticated          -- [LEGACY] lets role 'staff' + creator write tables
  using (exists (select 1 from venues v where v.id = venue_tables.venue_id and (v.created_by = auth.uid()
         or exists (select 1 from venue_members m where m.venue_id = v.id and m.user_id = auth.uid()))))
  with check (exists (select 1 from venues v where v.id = venue_tables.venue_id and (v.created_by = auth.uid()
         or exists (select 1 from venue_members m where m.venue_id = v.id and m.user_id = auth.uid()))));

-- venues
create policy venues_select on public.venues for select to public
  using (status = 'approved' or created_by = (select auth.uid()) or is_venue_member(id) or is_admin());
create policy venues_insert on public.venues for insert to authenticated
  with check (created_by = (select auth.uid()) and status = any (array['draft','pending_review']));
create policy venues_update on public.venues for update to authenticated
  using (is_venue_member(id, array['owner','manager'])) with check (is_venue_member(id, array['owner','manager']));
create policy "Public read approved venues" on public.venues for select to anon, authenticated
  using (status = 'approved' or created_by = auth.uid()
         or exists (select 1 from venue_members m where m.venue_id = venues.id and m.user_id = auth.uid()));   -- [LEGACY] redundant
create policy "Auth insert venue" on public.venues for insert to authenticated
  with check (created_by = auth.uid());                                                        -- [LEGACY] !!! see SECURITY_REVIEW #2 (no status check)
create policy "Owner update venue" on public.venues for update to authenticated                -- [LEGACY] !!! see SECURITY_REVIEW #2
  using (created_by = auth.uid() or exists (select 1 from venue_members m where m.venue_id = venues.id and m.user_id = auth.uid() and m.role = any (array['owner','manager'])))
  with check (created_by = auth.uid() or exists (select 1 from venue_members m where m.venue_id = venues.id and m.user_id = auth.uid() and m.role = any (array['owner','manager'])));

-- platform_settings: RLS enabled, no policy seen → readable/writable only via service role / SECURITY DEFINER functions.

-- EXECUTE grants (checked live): anon can execute only is_admin, is_venue_member, is_venue_staff, try_uuid, venue_is_public.
-- authenticated can execute the RPCs listed in section 4 header + those helpers.

-- ============================================================================
-- Intended state after supabase/migrations/20261228071500_public_read_and_security_fixes.sql
-- NOT applied to the live project by this commit.
-- ============================================================================

-- Khon Kaen Night — public read + security fixes
-- Idempotent. Safe to re-run. Do NOT apply until reviewed.
-- Policy names match supabase/schema_snapshot_2026-12-28.sql (live DB 2026-12-28).
--
-- Goals:
--   * anon can SELECT approved venues, published events, published floor plans,
--     active tables of approved venues, public reviews, and table availability
--   * drop legacy permissive policies that OR-cancel the 0001–0006 contract
--   * guard venues.status / plan / trial_* / created_by
--   * add nullable chat + sponsored columns

-- ── columns ────────────────────────────────────────────────────────────────
alter table public.venues add column if not exists line_id text;
alter table public.venues add column if not exists line_url text;
alter table public.venues add column if not exists facebook_url text;
alter table public.venues add column if not exists is_sponsored boolean not null default false;
alter table public.venues add column if not exists sponsored_rank integer;

create index if not exists venues_sponsored_idx
  on public.venues (is_sponsored, sponsored_rank)
  where is_sponsored;

-- ── drop legacy / redundant policies (SECURITY_REVIEW.md) ──────────────────
drop policy if exists "Insert self as owner" on public.venue_members;
drop policy if exists "Read own memberships" on public.venue_members;
drop policy if exists "Auth insert venue" on public.venues;
drop policy if exists "Owner update venue" on public.venues;
drop policy if exists "Public read approved venues" on public.venues;
drop policy if exists "Members manage tables" on public.venue_tables;
drop policy if exists "Public read active tables" on public.venue_tables;

-- Recreate the intended SELECT policies so anon can list approved venues
-- without touching venue_members (the legacy policy queried that table directly
-- and failed with 42501 for signed-out clients).
drop policy if exists venues_select on public.venues;
create policy venues_select on public.venues
  for select
  to anon, authenticated
  using (
    status = 'approved'
    or created_by = (select auth.uid())
    or public.is_venue_member(id)
    or public.is_admin()
  );

drop policy if exists tables_select_public on public.venue_tables;
create policy tables_select_public on public.venue_tables
  for select
  to anon, authenticated
  using (
    is_active
    and public.venue_is_public(venue_id)
    and exists (
      select 1 from public.floor_plans f
      where f.id = venue_tables.floor_plan_id and f.is_published
    )
  );

drop policy if exists events_select on public.events;
create policy events_select on public.events
  for select
  to anon, authenticated
  using (
    (status = 'published' and public.venue_is_public(venue_id))
    or public.is_venue_member(venue_id)
    or public.is_admin()
  );

drop policy if exists plans_select on public.floor_plans;
create policy plans_select on public.floor_plans
  for select
  to anon, authenticated
  using (
    (is_published and public.venue_is_public(venue_id))
    or public.is_venue_member(venue_id)
    or public.is_admin()
  );

drop policy if exists reviews_select on public.venue_reviews;
create policy reviews_select on public.venue_reviews
  for select
  to anon, authenticated
  using (
    public.venue_is_public(venue_id)
    or public.is_venue_member(venue_id)
    or public.is_admin()
  );

-- ── privileged venue columns ───────────────────────────────────────────────
-- Owners may edit listing fields. status / plan / trial_* / created_by stay
-- admin-only, except the SECURITY DEFINER trial paths:
--   * apply_venue_trial() sets trial fields when a venue is first approved
--   * block_booking_when_trial_expired() flips plan trial → expired
create or replace function public.guard_venue_privileged_columns()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Table owner / definer RPCs (admin_set_venue_status, trial helpers).
  if current_user in ('postgres', 'supabase_admin') then
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;

  -- apply_venue_trial(): first approval starts the 14-day trial.
  if old.status is distinct from 'approved'
     and new.status = 'approved'
     and new.plan = 'trial'
     and new.created_by is not distinct from old.created_by then
    return new;
  end if;

  -- block_booking_when_trial_expired(): customer booking insert expires the plan.
  if old.plan = 'trial'
     and new.plan = 'expired'
     and old.trial_ends_at is not null
     and old.trial_ends_at <= now()
     and new.status is not distinct from old.status
     and new.created_by is not distinct from old.created_by
     and new.trial_started_at is not distinct from old.trial_started_at
     and new.trial_ends_at is not distinct from old.trial_ends_at then
    return new;
  end if;

  if new.status is distinct from old.status
     or new.plan is distinct from old.plan
     or new.trial_started_at is distinct from old.trial_started_at
     or new.trial_ends_at is distinct from old.trial_ends_at
     or new.created_by is distinct from old.created_by
     or new.is_sponsored is distinct from old.is_sponsored
     or new.sponsored_rank is distinct from old.sponsored_rank then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists venues_guard_privileged_columns on public.venues;
create trigger venues_guard_privileged_columns
  before update on public.venues
  for each row
  execute function public.guard_venue_privileged_columns();

revoke all on function public.guard_venue_privileged_columns() from public, anon, authenticated;

-- ── availability for signed-out visitors ───────────────────────────────────
-- Returns venue_tables rows only (no booking PII). Safe for anon.
create or replace function public.get_available_tables(
  p_venue_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_guest_count int
)
returns setof public.venue_tables
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at
     or p_guest_count is null or p_guest_count < 1 then
    raise exception 'invalid_interval';
  end if;
  if not public.venue_is_public(p_venue_id) then
    raise exception 'venue_not_available';
  end if;
  return query
    select t.* from public.venue_tables t
    where t.venue_id = p_venue_id
      and t.is_active
      and t.capacity >= p_guest_count
      and not exists (
        select 1 from public.bookings b
        where b.table_id = t.id
          and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_starts_at, p_ends_at, '[)')
          and (b.status = 'confirmed' or (b.status = 'pending' and b.hold_expires_at > now()))
      )
    order by t.table_number;
end;
$$;

-- Occupancy without customer identity, if a client prefers SELECT over RPC.
create or replace view public.table_availability
with (security_invoker = false)
as
select
  b.table_id,
  b.venue_id,
  b.starts_at,
  b.ends_at,
  b.status
from public.bookings b
join public.venues v on v.id = b.venue_id
where v.status = 'approved'
  and (
    b.status = 'confirmed'
    or (b.status = 'pending' and b.hold_expires_at > now())
  );

revoke all on public.table_availability from public, anon, authenticated;
grant select on public.table_availability to anon, authenticated;

-- ── grants ─────────────────────────────────────────────────────────────────
grant select on public.venues, public.events, public.floor_plans, public.venue_tables, public.venue_reviews
  to anon, authenticated;

revoke update on public.venues from authenticated;
grant update (
  name_th, name_en, description_th, description_en, category, address, district,
  latitude, longitude, phone, cover_image_url, opening_hours, price_level, facilities,
  maps_url, open_time, close_time, music_hours, line_id, line_url, facebook_url
) on public.venues to authenticated;

grant execute on function public.get_available_tables(uuid, timestamptz, timestamptz, int)
  to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_venue_member(uuid, text[]) to anon, authenticated;
grant execute on function public.venue_is_public(uuid) to anon, authenticated;

-- Legacy helpers: keep the functions, stop exposing them as public RPCs.
revoke all on function public.after_venue_insert() from public, anon, authenticated;
revoke all on function public.is_venue_staff(uuid) from public, anon, authenticated;
revoke all on function public.apply_venue_trial() from public, anon, authenticated;
revoke all on function public.block_booking_when_trial_expired() from public, anon, authenticated;

-- ============================================================================
-- Intended state after supabase/migrations/20261230040000_venue_facts_and_watches.sql
-- NOT applied to the live project by this commit.
-- ============================================================================

alter table public.venues add column if not exists min_spend_thb integer
  check (min_spend_thb is null or min_spend_thb >= 0);
alter table public.venues add column if not exists dress_code_th text;
alter table public.venues add column if not exists dress_code_en text;
alter table public.venues add column if not exists vibe_th text;
alter table public.venues add column if not exists vibe_en text;

create table if not exists public.venue_watches (
  user_id uuid not null references public.profiles(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, venue_id)
);

alter table public.venue_watches enable row level security;

drop policy if exists venue_watches_own on public.venue_watches;
create policy venue_watches_own on public.venue_watches
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, delete on public.venue_watches to authenticated;

grant update (
  min_spend_thb, dress_code_th, dress_code_en, vibe_th, vibe_en
) on public.venues to authenticated;

-- ============================================================================
-- Intended state after supabase/migrations/20270102090000_qa_booking_inbox_onboarding.sql
-- NOT applied to the live project by this commit.
-- ============================================================================

-- Khon Kaen Night — QA fixes: hours parsing, booking errors, inbox, notifications,
-- venue onboarding, check-in / no-show, reviews after visit.
-- Idempotent. Safe to re-run. Do NOT apply until reviewed.
-- Does not drop customer/venue RLS isolation.

-- Columns used by onboarding / chat links. Safe if an earlier migration already added them.
alter table public.venues add column if not exists line_id text;
alter table public.venues add column if not exists line_url text;
alter table public.venues add column if not exists facebook_url text;
alter table public.venues add column if not exists is_sponsored boolean not null default false;
alter table public.venues add column if not exists sponsored_rank integer;

-- ── hours helpers ──────────────────────────────────────────────────────────
-- Live rows store a day as text "17:00-02:00", "closed", or [{open,close}].

create or replace function public.hours_day_windows(p_day jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_text text;
  v_open text;
  v_close text;
  v_match text[];
begin
  if p_day is null or p_day = 'null'::jsonb then
    return '[]'::jsonb;
  end if;

  if jsonb_typeof(p_day) = 'array' then
    return p_day;
  end if;

  if jsonb_typeof(p_day) = 'object' and p_day ? 'open' and p_day ? 'close' then
    return jsonb_build_array(p_day);
  end if;

  if jsonb_typeof(p_day) = 'string' then
    v_text := lower(btrim(p_day #>> '{}'));
    if v_text in ('', 'closed', 'ปิด') then
      return '[]'::jsonb;
    end if;
    v_match := regexp_match(v_text, '^(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})$');
    if v_match is null then
      return '[]'::jsonb;
    end if;
    v_open := lpad(v_match[1], 5, '0');
    v_close := lpad(v_match[2], 5, '0');
    return jsonb_build_array(jsonb_build_object('open', v_open, 'close', v_close));
  end if;

  return '[]'::jsonb;
end;
$$;

create or replace function public.venue_hours_missing(p_hours jsonb)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  k text;
  windows jsonb;
begin
  if p_hours is null or p_hours = '{}'::jsonb or jsonb_typeof(p_hours) <> 'object' then
    return true;
  end if;
  foreach k in array array['sun','mon','tue','wed','thu','fri','sat'] loop
    windows := public.hours_day_windows(p_hours -> k);
    if jsonb_typeof(windows) = 'array' and jsonb_array_length(windows) > 0 then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

create or replace function public.venue_is_open(p_hours jsonb, p_start timestamptz, p_end timestamptz)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  v_s timestamp := p_start at time zone 'Asia/Bangkok';
  v_e timestamp := p_end at time zone 'Asia/Bangkok';
  d date;
  k text;
  w jsonb;
  o timestamp;
  c timestamp;
  windows jsonb;
begin
  -- Empty hours are not "always open".
  if public.venue_hours_missing(p_hours) then
    return false;
  end if;
  if p_start is null or p_end is null or p_end <= p_start then
    return false;
  end if;

  foreach d in array array[v_s::date - 1, v_s::date] loop
    k := (array['sun','mon','tue','wed','thu','fri','sat'])[extract(dow from d)::int + 1];
    windows := public.hours_day_windows(p_hours -> k);
    if jsonb_typeof(windows) <> 'array' then
      continue;
    end if;
    for w in select value from jsonb_array_elements(windows) loop
      if jsonb_typeof(w) <> 'object' then
        continue;
      end if;
      begin
        o := d + (w ->> 'open')::time;
        c := d + (w ->> 'close')::time;
      exception when others then
        continue;
      end;
      if c <= o then
        c := c + interval '1 day';
      end if;
      if v_s >= o and v_e <= c then
        return true;
      end if;
    end loop;
  end loop;
  return false;
end;
$$;

revoke all on function public.hours_day_windows(jsonb) from public, anon, authenticated;
revoke all on function public.venue_hours_missing(jsonb) from public, anon, authenticated;
revoke all on function public.venue_is_open(jsonb, timestamptz, timestamptz) from public, anon, authenticated;

-- ── booking statuses: seated + no_show ─────────────────────────────────────
do $$
declare r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.bookings'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%status%'
      and pg_get_constraintdef(c.oid) ilike '%pending%'
  loop
    execute format('alter table public.bookings drop constraint %I', r.conname);
  end loop;

  for r in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.bookings'::regclass
      and c.contype = 'x'
  loop
    execute format('alter table public.bookings drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings
  add constraint bookings_status_check
  check (status in ('pending','confirmed','rejected','cancelled','expired','completed','seated','no_show'));

alter table public.bookings drop constraint if exists bookings_no_overlap_active;
alter table public.bookings
  add constraint bookings_no_overlap_active
  exclude using gist (table_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
  where (status = any (array['pending','confirmed','seated']));

drop index if exists no_overlapping_active_bookings;
create index no_overlapping_active_bookings on public.bookings
  using gist (table_id, tstzrange(starts_at, ends_at, '[)'))
  where status = any (array['pending','confirmed','seated']);

-- ── thread read receipts (unread counts) ───────────────────────────────────
create table if not exists public.venue_thread_reads (
  user_id uuid not null references public.profiles(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (user_id, venue_id, customer_id)
);

alter table public.venue_thread_reads enable row level security;

drop policy if exists thread_reads_own on public.venue_thread_reads;
create policy thread_reads_own on public.venue_thread_reads
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.venue_thread_reads to authenticated;

-- ── notifications helpers ──────────────────────────────────────────────────
create or replace function public.notify_venue_members(p_venue_id uuid, p_type text, p_booking_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications(user_id, title, body, type, related_booking_id)
  select user_id, 'notif.' || p_type || '.title', 'notif.' || p_type || '.body', p_type, p_booking_id
  from public.venue_members where venue_id = p_venue_id
$$;

create or replace function public.notify_venue_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sender_role = 'customer' then
    insert into public.notifications(user_id, title, body, type)
    select m.user_id, 'notif.message_from_customer.title', 'notif.message_from_customer.body', 'message_from_customer'
    from public.venue_members m
    where m.venue_id = new.venue_id and m.user_id is distinct from new.user_id;
  elsif new.sender_role = 'venue' then
    insert into public.notifications(user_id, title, body, type)
    values (new.customer_id, 'notif.message_from_venue.title', 'notif.message_from_venue.body', 'message_from_venue');
  end if;
  return new;
end;
$$;

drop trigger if exists venue_messages_notify_trg on public.venue_messages;
create trigger venue_messages_notify_trg
  after insert on public.venue_messages
  for each row execute function public.notify_venue_message();

revoke all on function public.notify_venue_message() from public, anon, authenticated;

-- ── booking RPCs ───────────────────────────────────────────────────────────
create or replace function public.get_available_tables(
  p_venue_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_guest_count int
)
returns setof public.venue_tables
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at
     or p_guest_count is null or p_guest_count < 1 then
    raise exception 'invalid_interval';
  end if;
  if not public.venue_is_public(p_venue_id) then
    raise exception 'venue_not_available';
  end if;
  return query
    select t.* from public.venue_tables t
    where t.venue_id = p_venue_id
      and t.is_active
      and t.capacity >= p_guest_count
      and not exists (
        select 1 from public.bookings b
        where b.table_id = t.id
          and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_starts_at, p_ends_at, '[)')
          and (
            b.status in ('confirmed','seated')
            or (b.status = 'pending' and b.hold_expires_at > now())
          )
      )
    order by t.table_number;
end;
$$;

create or replace function public.create_booking_request(
  p_table_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_guest_count integer,
  p_customer_name text,
  p_customer_phone text,
  p_customer_note text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_table public.venue_tables;
  v_venue public.venues;
  v_row public.bookings;
  v_hold int;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and account_status = 'active') then
    raise exception 'account_inactive' using errcode = '42501';
  end if;
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at
     or p_ends_at - p_starts_at > interval '12 hours' or p_starts_at <= now() then
    raise exception 'invalid_interval';
  end if;
  if coalesce(trim(p_customer_name), '') = '' or coalesce(trim(p_customer_phone), '') = '' then
    raise exception 'invalid_contact';
  end if;

  select * into v_table from public.venue_tables where id = p_table_id and is_active;
  if not found then raise exception 'table_not_found'; end if;
  select * into v_venue from public.venues where id = v_table.venue_id and status = 'approved';
  if not found then raise exception 'venue_not_available'; end if;
  if p_guest_count is null or p_guest_count < 1 or p_guest_count > v_table.capacity then
    raise exception 'guest_count_exceeds_capacity';
  end if;
  if public.venue_hours_missing(v_venue.opening_hours) then
    raise exception 'hours_missing';
  end if;
  if not public.venue_is_open(v_venue.opening_hours, p_starts_at, p_ends_at) then
    raise exception 'venue_closed';
  end if;

  perform public.expire_overdue_bookings();
  select (value #>> '{}')::int into v_hold from public.platform_settings where key = 'pending_hold_minutes';
  v_hold := coalesce(v_hold, 15);

  begin
    insert into public.bookings(
      booking_reference, customer_id, venue_id, table_id, booking_date, starts_at, ends_at,
      guest_count, customer_name, customer_phone, customer_note, status, hold_expires_at
    )
    values (
      'KKN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
      v_uid, v_venue.id, v_table.id,
      (p_starts_at at time zone 'Asia/Bangkok')::date, p_starts_at, p_ends_at, p_guest_count,
      trim(p_customer_name), trim(p_customer_phone), p_customer_note, 'pending',
      now() + make_interval(mins => v_hold)
    )
    returning * into v_row;
  exception when exclusion_violation then
    raise exception 'table_unavailable' using errcode = '23P01';
  end;

  insert into public.booking_status_history(booking_id, old_status, new_status, changed_by)
  values (v_row.id, null, 'pending', v_uid);
  perform public.notify_venue_members(v_venue.id, 'booking_requested', v_row.id);
  insert into public.notifications(user_id, title, body, type, related_booking_id)
  values (v_uid, 'notif.booking_request_sent.title', 'notif.booking_request_sent.body', 'booking_request_sent', v_row.id);
  return v_row;
end;
$$;

create or replace function public.update_booking_status(
  p_booking_id uuid,
  p_new_status text,
  p_note text default null,
  p_rejection_reason text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_b public.bookings;
  v_old text;
  v_member boolean;
  v_admin boolean;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'booking_not_found'; end if;
  v_member := public.is_venue_member(v_b.venue_id);
  v_admin := public.is_admin();
  if not (v_member or v_admin) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not (
       (v_b.status = 'pending' and p_new_status in ('confirmed','rejected'))
    or (v_b.status = 'confirmed' and p_new_status in ('seated','no_show','completed','cancelled'))
    or (v_b.status = 'seated' and p_new_status in ('completed','cancelled'))
  ) then
    raise exception 'invalid_status_transition';
  end if;
  if v_b.status = 'pending' and v_b.hold_expires_at <= now() then
    raise exception 'booking_expired';
  end if;
  if p_new_status = 'rejected' and coalesce(trim(p_rejection_reason), '') = '' then
    raise exception 'rejection_reason_required';
  end if;
  if v_admin and not v_member and coalesce(trim(p_note), '') = '' then
    raise exception 'admin_reason_required';
  end if;

  v_old := v_b.status;
  update public.bookings set
    status = p_new_status,
    hold_expires_at = null,
    venue_note = coalesce(p_note, venue_note),
    rejection_reason = case when p_new_status = 'rejected' then trim(p_rejection_reason) else rejection_reason end
  where id = p_booking_id
  returning * into v_b;

  insert into public.booking_status_history(booking_id, old_status, new_status, changed_by, note)
  values (v_b.id, v_old, p_new_status, v_uid, p_note);
  if v_admin and not v_member then
    insert into public.admin_audit_log(admin_id, action, target_type, target_id, reason, metadata)
    values (v_uid, 'booking_status_change', 'booking', v_b.id, p_note, jsonb_build_object('from', v_old, 'to', p_new_status));
  end if;
  insert into public.notifications(user_id, title, body, type, related_booking_id)
  values (
    v_b.customer_id,
    'notif.booking_' || p_new_status || '.title',
    'notif.booking_' || p_new_status || '.body',
    'booking_' || p_new_status,
    v_b.id
  );
  return v_b;
end;
$$;

grant execute on function public.get_available_tables(uuid, timestamptz, timestamptz, int) to anon, authenticated;
grant execute on function public.create_booking_request(uuid, timestamptz, timestamptz, int, text, text, text) to authenticated;
grant execute on function public.update_booking_status(uuid, text, text, text) to authenticated;

-- ── reviews after a visit ──────────────────────────────────────────────────
drop policy if exists reviews_insert on public.venue_reviews;
create policy reviews_insert on public.venue_reviews
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and public.venue_is_public(venue_id)
    and exists (
      select 1 from public.bookings b
      where b.customer_id = (select auth.uid())
        and b.venue_id = venue_reviews.venue_id
        and b.status in ('seated','completed')
    )
  );

drop policy if exists reviews_update_own on public.venue_reviews;
create policy reviews_update_own on public.venue_reviews
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.bookings b
      where b.customer_id = (select auth.uid())
        and b.venue_id = venue_reviews.venue_id
        and b.status in ('seated','completed')
    )
  );

grant select on public.venue_reviews to anon, authenticated;
grant insert, update on public.venue_reviews to authenticated;

-- ── venue onboarding ───────────────────────────────────────────────────────
grant insert on public.venues to authenticated;
grant insert on public.floor_plans to authenticated;
grant insert on public.venue_tables to authenticated;

create or replace function public.submit_venue_application(
  p_name_th text,
  p_name_en text,
  p_category text,
  p_opening_hours jsonb,
  p_line_id text default null,
  p_facebook_url text default null,
  p_cover_image_url text default null,
  p_phone text default null,
  p_district text default null,
  p_address text default null
)
returns public.venues
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.venues;
  v_slug text;
  v_plan uuid;
  v_base text;
  i int;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and account_status = 'active') then
    raise exception 'account_inactive' using errcode = '42501';
  end if;
  if coalesce(trim(p_name_th), '') = '' and coalesce(trim(p_name_en), '') = '' then
    raise exception 'invalid_contact';
  end if;
  if p_category is null or p_category not in ('pub','bar','nightclub','lounge','live_music','restaurant','entertainment') then
    raise exception 'invalid_interval';
  end if;
  if public.venue_hours_missing(p_opening_hours) then
    raise exception 'hours_missing';
  end if;
  if exists (select 1 from public.venues where created_by = v_uid and status in ('draft','pending_review')) then
    raise exception 'venue_pending';
  end if;

  v_base := lower(regexp_replace(coalesce(nullif(trim(p_name_en), ''), trim(p_name_th), 'venue'), '[^a-zA-Z0-9]+', '-', 'g'));
  v_base := trim(both '-' from v_base);
  if v_base = '' then v_base := 'venue'; end if;
  v_slug := v_base;
  i := 0;
  while exists (select 1 from public.venues where slug = v_slug) loop
    i := i + 1;
    v_slug := v_base || '-' || i::text;
  end loop;

  insert into public.venues(
    name_th, name_en, slug, category, opening_hours, line_id, facebook_url, cover_image_url,
    phone, district, address, status, created_by, plan
  ) values (
    nullif(trim(p_name_th), ''),
    nullif(trim(p_name_en), ''),
    v_slug,
    p_category,
    p_opening_hours,
    nullif(trim(p_line_id), ''),
    nullif(trim(p_facebook_url), ''),
    nullif(trim(p_cover_image_url), ''),
    nullif(trim(p_phone), ''),
    nullif(trim(p_district), ''),
    nullif(trim(p_address), ''),
    'pending_review',
    v_uid,
    'trial'
  )
  returning * into v_row;

  insert into public.venue_members(venue_id, user_id, role)
  values (v_row.id, v_uid, 'owner')
  on conflict (venue_id, user_id) do update set role = 'owner';

  update public.profiles
  set role = 'venue_owner'
  where id = v_uid and role = 'customer';

  insert into public.floor_plans(venue_id, name, is_published)
  values (v_row.id, 'Main', true)
  returning id into v_plan;

  insert into public.venue_tables(venue_id, floor_plan_id, table_number, name, capacity, table_type, position_x, position_y, width, height, shape)
  values
    (v_row.id, v_plan, 'T1', 'T1', 4, 'standard', 40, 40, 80, 80, 'rect'),
    (v_row.id, v_plan, 'T2', 'T2', 4, 'standard', 160, 40, 80, 80, 'rect'),
    (v_row.id, v_plan, 'T3', 'T3', 6, 'sofa', 40, 160, 120, 80, 'rect'),
    (v_row.id, v_plan, 'VIP1', 'VIP1', 8, 'vip', 200, 160, 120, 90, 'rect');

  insert into public.notifications(user_id, title, body, type)
  values (v_uid, 'notif.venue_submitted.title', 'notif.venue_submitted.body', 'venue_submitted');

  return v_row;
end;
$$;

grant execute on function public.submit_venue_application(text, text, text, jsonb, text, text, text, text, text, text) to authenticated;

-- ── admin sponsored flag ───────────────────────────────────────────────────
create or replace function public.admin_set_venue_sponsored(
  p_venue_id uuid,
  p_sponsored boolean,
  p_rank integer default null
)
returns public.venues
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.venues;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.venues
  set is_sponsored = coalesce(p_sponsored, false),
      sponsored_rank = case when coalesce(p_sponsored, false) then p_rank else null end
  where id = p_venue_id
  returning * into v;
  if not found then raise exception 'venue_not_found'; end if;
  insert into public.admin_audit_log(admin_id, action, target_type, target_id, metadata)
  values (
    auth.uid(),
    'venue_sponsored',
    'venue',
    p_venue_id,
    jsonb_build_object('is_sponsored', v.is_sponsored, 'sponsored_rank', v.sponsored_rank)
  );
  return v;
end;
$$;

grant execute on function public.admin_set_venue_status(uuid, text, text) to authenticated;
grant execute on function public.admin_set_venue_sponsored(uuid, boolean, integer) to authenticated;
grant execute on function public.admin_extend_venue_trial(uuid, integer) to authenticated;

-- Owners may update listing contact fields even if the earlier grant migration is pending.
grant update (
  name_th, name_en, description_th, description_en, category, address, district,
  phone, cover_image_url, opening_hours, line_id, line_url, facebook_url
) on public.venues to authenticated;
