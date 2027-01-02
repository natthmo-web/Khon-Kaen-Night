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
