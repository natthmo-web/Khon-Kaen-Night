# Supabase security & consistency review — Khon Kaen Night (live DB, 2026-12-28)

Method: read-only introspection of the hosted project `xhmlirjwkndvtvjgkwbe` (policies, grants, functions,
triggers). **Nothing was modified and no exploit was attempted** — findings come from reading the policy
definitions. Re-verify each one against the live DB before changing anything.

Root cause of most items: the project was first prototyped as a plain-JS web app with permissive policies
(`FIX_*.sql`). Migrations 0001–0006 added strict policies, but Postgres RLS policies are **OR-ed together**, so
the older permissive policies are still active and cancel out the strict ones.

## Critical

### 1. Any signed-in user can make themselves owner of any venue
Policy `"Insert self as owner"` on `venue_members`: `FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid())`.
It does not constrain `venue_id` or `role`. An authenticated user can insert `(venue_id = <any venue>, user_id = self, role = 'owner')`.
`is_venue_member()` then returns true, which grants: read all that venue's bookings (customer names + phone numbers),
read all its chat threads, reply as the venue, confirm/reject bookings, edit tables/floor plans/events.
Creators are already added as owner by triggers (`venue_creator_owner`, `trg_after_venue_insert`), so the policy is not needed.

### 2. Venue creators/owners can approve their own venue and change their plan
- `"Auth insert venue"` (`WITH CHECK (created_by = auth.uid())`) has no status check, so a user can insert a venue directly as `approved`
  (the stricter `venues_insert` only allows draft/pending_review, but permissive policies are OR-ed).
- `"Owner update venue"` and `venues_update` allow owner/manager (and the creator) to update **any column**, including
  `status`, `plan`, `trial_ends_at`, `created_by` → self-approve, extend/replace the trial.
Fix direction: drop the two legacy policies, and add a BEFORE UPDATE guard so only admins (via `admin_set_venue_status`,
`admin_extend_venue_trial`, …) can change `status/plan/trial_*/created_by`. **Careful:** `block_booking_when_trial_expired()`
(SECURITY DEFINER, fired by a *customer's* booking insert) legitimately flips `plan` trial→expired, and `apply_venue_trial()`
sets trial fields — the guard must allow those paths. Test booking creation after adding it.

## Medium

### 3. Legacy table policies bypass the intended rules
- `"Members manage tables"` (ALL): the venue creator and **any** member including role `staff` can write `venue_tables`
  (intended: owner/manager only via `tables_write`).
- `"Public read active tables"` (SELECT to anon): exposes active tables of **any** venue (even not approved / not on a published floor plan)
  (intended: `tables_select_public`).
- `"Public read approved venues"`, `"Read own memberships"`: redundant duplicates of `venues_select` / `members_select`.

### 4. Hold expiry is lazy
`expire_overdue_bookings()` is not executable by clients and is only called from inside `create_booking_request`.
So a pending booking past `hold_expires_at` stays `pending` (no `expired` notification) until *someone creates a booking*.
`update_booking_status` does reject it with `booking_expired`, and `get_available_tables` already ignores expired holds,
but customers/staff UIs showing `status='pending'` can look stale. I did **not** check whether a `pg_cron` job exists
(`select * from cron.job`). If not, schedule `select public.expire_overdue_bookings();` every minute.

### 5. Hold length inconsistency
`create_booking_request` falls back to **15** minutes if `platform_settings.pending_hold_minutes` is missing; the live setting is **60**.
When migrating to the new (Singapore) project, make sure the setting row is seeded, or the hold silently becomes 15.

## Low / cleanup
- Two triggers on `venues` insert do the same thing (`add_venue_creator_as_owner`, `after_venue_insert`) — keep one.
- `is_venue_staff()` is a legacy helper from the web prototype (anon-executable, uses `created_by` OR membership) — unused by 0001–0006 policies; drop once the legacy web prototype is retired.
- Index `idx_venue_messages_venue (venue_id, created_at)` overlaps `venue_messages_thread_idx (venue_id, customer_id, created_at)`.
- `profiles_select` lets a user read only their own profile (and admins all), so venue staff see customer identity only through `bookings.customer_name/phone` — intended, just be aware when building the staff chat UI (no customer name for chat threads unless a booking exists; add a display-name path deliberately).
- `platform_settings` has RLS on and no policy → clients cannot read `pending_hold_minutes`; if the app needs it, expose it via an RPC.

## Verified OK
- Grants: `notify_venue_members`, `expire_overdue_bookings`, `venue_is_open` are **not** executable by `anon`/`authenticated`; all `admin_*` RPCs check `is_admin()` and are not executable by `anon`.
- `bookings` has no client INSERT/UPDATE/DELETE policy → writes only through `create_booking_request` / `update_booking_status` / `cancel_booking`.
- Double booking is prevented at the DB level (GiST exclusion constraint on `table_id` + `tstzrange(starts_at, ends_at)` for pending/confirmed).
- Chat: customers can only insert as themselves (`customer_id = user_id = auth.uid()`), threads are isolated by `customer_id`; staff must be a venue member.
- Realtime publication contains `bookings`, `notifications`, `venue_messages`; the SELECT policies above gate what each subscriber receives.

## Proposed cleanup SQL (NOT executed — review, test on a branch/staging project first)
```sql
-- #1
drop policy if exists "Insert self as owner" on public.venue_members;
drop policy if exists "Read own memberships" on public.venue_members;
-- #2 (after adding the column guard described above)
drop policy if exists "Auth insert venue" on public.venues;
drop policy if exists "Owner update venue" on public.venues;
drop policy if exists "Public read approved venues" on public.venues;
-- #3
drop policy if exists "Members manage tables" on public.venue_tables;
drop policy if exists "Public read active tables" on public.venue_tables;
-- #4 (cleanup)
drop trigger if exists trg_after_venue_insert on public.venues;
drop function if exists public.after_venue_insert();
```
Before dropping, grep the Flutter/Next.js code for flows that relied on a legacy policy (e.g. venue creation, owner editing their venue before approval,
admin listing). The strict policies from migrations 0001–0006 are the intended contract.
