-- Khon Kaen Night — venue facts + promo watches
-- Idempotent. Safe to re-run. Do NOT apply until reviewed.
-- Does not drop policies or change booking RPCs.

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
