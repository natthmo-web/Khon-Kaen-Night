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
