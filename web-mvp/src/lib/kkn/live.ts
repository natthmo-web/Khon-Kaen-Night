import type { SupabaseClient } from "@supabase/supabase-js";
import { assetUrl } from "./assets";
import { normalizeHours } from "./time";
import type { Booking, ChatMsg, Member, NightEvent, Notice, Review, Venue, VTable } from "./types";

export const SUPABASE_URL = "https://xhmlirjwkndvtvjgkwbe.supabase.co";
export const SUPABASE_KEY = "sb_publishable_kxYweoPIdapnPFs4z3sTog_KB-k5ZeG";

const COVERS = [assetUrl("/covers/pub.jpg"), assetUrl("/covers/roof.jpg"), assetUrl("/covers/stage.jpg"), assetUrl("/covers/lounge.jpg")];

let client: SupabaseClient | null = null;

export async function getSb(): Promise<SupabaseClient> {
  if (!client) {
    const { createClient } = await import("@supabase/supabase-js");
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
  }
  return client;
}

export const ERROR_CODES = [
  "not_authenticated",
  "account_inactive",
  "invalid_interval",
  "invalid_contact",
  "table_not_found",
  "venue_not_available",
  "guest_count_exceeds_capacity",
  "venue_closed",
  "hours_missing",
  "hours_parse",
  "table_unavailable",
  "trial_expired",
  "booking_not_found",
  "not_cancellable",
  "cancellation_window_closed",
  "forbidden",
  "invalid_status_transition",
  "booking_expired",
  "rejection_reason_required",
  "admin_reason_required",
  "venue_not_found",
  "user_not_found",
  "venue_pending",
  "review_after_visit",
] as const;

export function codeFrom(error: { message?: string; details?: string; hint?: string } | null): string {
  const blob = `${error?.message ?? ""} ${error?.details ?? ""} ${error?.hint ?? ""}`;
  if (blob.includes("cannot extract elements from a scalar") || blob.includes("hours_parse")) return "hours_parse";
  for (const code of ERROR_CODES) if (blob.includes(code)) return code;
  return "unknown";
}

function coverFor(id: string, url: string | null | undefined): string {
  if (url && /^https?:/i.test(url)) return url;
  let h = 0;
  for (const c of id) h = (h + c.charCodeAt(0)) % COVERS.length;
  return COVERS[h] ?? COVERS[0];
}

type VenueRow = {
  id: string;
  name_th: string | null;
  name_en: string | null;
  slug: string;
  description_th: string | null;
  description_en: string | null;
  category: Venue["category"];
  address: string | null;
  district: string | null;
  province: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  cover_image_url: string | null;
  status: Venue["status"] | string;
  opening_hours: unknown;
  price_level: number | null;
  facilities: string[] | null;
  line_id: string | null;
  line_url?: string | null;
  facebook_url?: string | null;
  is_sponsored?: boolean | null;
  sponsored_rank?: number | null;
  plan: Venue["plan"] | null;
  trial_ends_at: string | null;
  min_spend_thb?: number | null;
  dress_code_th?: string | null;
  dress_code_en?: string | null;
  vibe_th?: string | null;
  vibe_en?: string | null;
};

function mapVenue(row: VenueRow, allowUnapproved = false): Venue | null {
  const status = (row.status || "approved") as Venue["status"];
  if (status !== "approved" && !allowUnapproved) return null;
  const price = row.price_level && row.price_level >= 1 && row.price_level <= 4 ? (row.price_level as 1 | 2 | 3 | 4) : 2;
  const lineId = row.line_id ?? "";
  return {
    id: row.id,
    name_th: row.name_th ?? "",
    name_en: row.name_en ?? "",
    slug: row.slug,
    description_th: row.description_th ?? "",
    description_en: row.description_en ?? "",
    category: row.category,
    address: row.address ?? "",
    district: row.district ?? "",
    province: row.province ?? "Khon Kaen",
    latitude: row.latitude ?? 16.44,
    longitude: row.longitude ?? 102.83,
    phone: row.phone ?? "",
    cover: coverFor(row.id, row.cover_image_url),
    status,
    opening_hours: normalizeHours(row.opening_hours),
    price_level: price,
    facilities: row.facilities ?? [],
    line_id: lineId,
    line_url: row.line_url ?? (lineId ? `https://line.me/R/ti/p/${lineId.startsWith("@") ? lineId : `@${lineId}`}` : ""),
    facebook_url: row.facebook_url ?? "",
    is_sponsored: Boolean(row.is_sponsored),
    sponsored_rank: row.sponsored_rank ?? null,
    plan: row.plan ?? "active",
    trial_ends_at: row.trial_ends_at,
    min_spend_thb: row.min_spend_thb ?? null,
    dress_code_th: row.dress_code_th ?? null,
    dress_code_en: row.dress_code_en ?? null,
    vibe_th: row.vibe_th ?? null,
    vibe_en: row.vibe_en ?? null,
  };
}

function mapTables(rows: VTable[] | null): VTable[] {
  return (rows ?? []).map((t) => ({
    ...t,
    position_x: Number(t.position_x),
    position_y: Number(t.position_y),
    width: Number(t.width),
    height: Number(t.height),
    rotation: Number(t.rotation ?? 0),
    capacity: Number(t.capacity),
  }));
}

export type PublicCatalog = {
  venues: Venue[];
  tables: VTable[];
  events: NightEvent[];
  reviews: Review[];
};

export type LiveSnapshot = PublicCatalog & {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  role: string;
  bookings: Booking[];
  messages: ChatMsg[];
  notices: Notice[];
  favorites: { user_id: string; venue_id: string }[];
  members: Member[];
};

let catalogInflight: Promise<{ ok: true; catalog: PublicCatalog } | { ok: false; message: string; code: string }> | null = null;

export async function fetchPublicCatalog(): Promise<{ ok: true; catalog: PublicCatalog } | { ok: false; message: string; code: string }> {
  if (catalogInflight) return catalogInflight;
  catalogInflight = loadPublicCatalog().finally(() => {
    catalogInflight = null;
  });
  return catalogInflight;
}

async function loadPublicCatalog(): Promise<{ ok: true; catalog: PublicCatalog } | { ok: false; message: string; code: string }> {
  const sb = await getSb();
  const [venuesRes, tablesRes, eventsRes, reviewsRes] = await Promise.all([
    sb.from("venues").select("*").eq("status", "approved"),
    sb.from("venue_tables").select("*").eq("is_active", true),
    sb.from("events").select("id,venue_id,title_th,title_en,start_at,status,description_th,description_en").eq("status", "published"),
    sb.from("venue_reviews").select("id,venue_id,user_id,rating,body,created_at"),
  ]);
  const firstError = [venuesRes, tablesRes, eventsRes].find((r) => r.error);
  if (firstError?.error) {
    return { ok: false, message: firstError.error.message, code: codeFrom(firstError.error) };
  }
  const venues = ((venuesRes.data ?? []) as VenueRow[]).map((row) => mapVenue(row)).filter((v): v is Venue => Boolean(v));
  if (venues.length === 0) {
    return { ok: false, message: "empty_catalog", code: "unknown" };
  }
  return {
    ok: true,
    catalog: {
      venues,
      tables: mapTables(tablesRes.data as VTable[] | null),
      events: ((eventsRes.data ?? []) as NightEvent[])
        .filter((e) => Date.parse(e.start_at) > Date.now() - 6 * 3600 * 1000)
        .map((e) => ({ ...e, status: e.status ?? "published" })),
      reviews: ((reviewsRes.data ?? []) as Omit<Review, "author_name">[]).map((r) => ({ ...r, author_name: "" })),
    },
  };
}

const availabilityCache = new Map<string, { at: number; ids: Set<string> }>();

export async function fetchAvailableTableIds(
  venueId: string,
  start: Date,
  end: Date,
  guests: number,
): Promise<Set<string> | null> {
  const key = `${venueId}|${start.toISOString()}|${end.toISOString()}|${guests}`;
  const hit = availabilityCache.get(key);
  if (hit && Date.now() - hit.at < 30_000) return hit.ids;
  try {
    const sb = await getSb();
    const { data, error } = await sb.rpc("get_available_tables", {
      p_venue_id: venueId,
      p_starts_at: start.toISOString(),
      p_ends_at: end.toISOString(),
      p_guest_count: guests,
    });
    if (error || !Array.isArray(data)) return null;
    const ids = new Set(data.map((row: { id: string }) => row.id));
    availabilityCache.set(key, { at: Date.now(), ids });
    return ids;
  } catch {
    return null;
  }
}

export async function fetchLive(): Promise<{ ok: true; snap: LiveSnapshot } | { ok: false; message: string; code: string }> {
  const sb = await getSb();
  const { data: sessionData, error: sessionError } = await sb.auth.getSession();
  if (sessionError) return { ok: false, message: sessionError.message, code: codeFrom(sessionError) };
  const user = sessionData.session?.user;
  if (!user) return { ok: false, message: "not_authenticated", code: "not_authenticated" };

  const catalog = await fetchPublicCatalog();
  if (!catalog.ok) return catalog;

  const [bookingsRes, messagesRes, noticesRes, favRes, memRes, profileRes] = await Promise.all([
    sb.from("bookings").select("*").order("starts_at", { ascending: false }),
    sb.from("venue_messages").select("*").order("created_at", { ascending: true }),
    sb.from("notifications").select("*").order("created_at", { ascending: false }),
    sb.from("favorites").select("user_id,venue_id"),
    sb.from("venue_members").select("venue_id,user_id,role"),
    sb.from("profiles").select("full_name,phone,role,preferred_language").eq("id", user.id).maybeSingle(),
  ]);

  const firstError = [bookingsRes, messagesRes, noticesRes, memRes, profileRes].find((r) => r.error);
  if (firstError?.error) {
    return { ok: false, message: firstError.error.message, code: codeFrom(firstError.error) };
  }

  const profile = profileRes.data as { full_name: string | null; phone: string | null; role: string | null } | null;
  const members = (memRes.data ?? []) as Member[];
  const role = profile?.role ?? "customer";
  const staffCatalog = await loadStaffCatalog(sb, user.id, role, members, catalog.catalog);

  return {
    ok: true,
    snap: {
      ...staffCatalog,
      userId: user.id,
      email: user.email ?? "",
      fullName: profile?.full_name ?? (user.user_metadata?.full_name as string) ?? "",
      phone: profile?.phone ?? "",
      role,
      bookings: (bookingsRes.data ?? []) as Booking[],
      messages: (messagesRes.data ?? []) as ChatMsg[],
      notices: (noticesRes.data ?? []) as Notice[],
      favorites: (favRes.data ?? []) as { user_id: string; venue_id: string }[],
      members,
    },
  };
}

async function loadStaffCatalog(
  sb: SupabaseClient,
  userId: string,
  role: string,
  members: Member[],
  catalog: PublicCatalog,
): Promise<PublicCatalog> {
  const mine = members.filter((m) => m.user_id === userId);
  const admin = role === "admin";
  if (!admin && mine.length === 0 && role !== "venue_owner" && role !== "venue_staff") return catalog;
  const venueIds = admin ? catalog.venues.map((v) => v.id) : [...new Set(mine.map((m) => m.venue_id))];
  if (venueIds.length === 0) return catalog;
  const [tablesRes, eventsRes, venuesRes] = await Promise.all([
    sb.from("venue_tables").select("*").in("venue_id", venueIds),
    sb.from("events").select("id,venue_id,title_th,title_en,start_at,status,description_th,description_en").in("venue_id", venueIds),
    sb.from("venues").select("*").in("id", venueIds),
  ]);
  const tablesById = new Map(catalog.tables.map((tb) => [tb.id, tb]));
  for (const tb of mapTables(tablesRes.data as VTable[] | null)) tablesById.set(tb.id, tb);
  const eventsById = new Map(catalog.events.map((ev) => [ev.id, ev]));
  for (const ev of (eventsRes.data ?? []) as NightEvent[]) eventsById.set(ev.id, ev);
  const venuesById = new Map(catalog.venues.map((v) => [v.id, v]));
  for (const row of (venuesRes.data ?? []) as VenueRow[]) {
    const mapped = mapVenue(row, true);
    if (mapped) venuesById.set(mapped.id, mapped);
  }
  return {
    ...catalog,
    venues: [...venuesById.values()],
    tables: [...tablesById.values()],
    events: [...eventsById.values()],
  };
}

export async function setTableActiveLive(tableId: string, isActive: boolean) {
  const sb = await getSb();
  const { error } = await sb.from("venue_tables").update({ is_active: isActive }).eq("id", tableId);
  if (error) return { ok: false as const, message: error.message, code: codeFrom(error) };
  availabilityCache.clear();
  return { ok: true as const };
}

export async function saveEventLive(input: {
  id?: string;
  venueId: string;
  titleTh: string;
  titleEn: string;
  descriptionTh: string;
  descriptionEn: string;
  startAt: string;
  status: "draft" | "published" | "cancelled";
}) {
  const sb = await getSb();
  const row = {
    venue_id: input.venueId,
    title_th: input.titleTh.trim() || null,
    title_en: input.titleEn.trim() || null,
    description_th: input.descriptionTh.trim() || null,
    description_en: input.descriptionEn.trim() || null,
    start_at: input.startAt,
    status: input.status,
  };
  const query = input.id ? sb.from("events").update(row).eq("id", input.id) : sb.from("events").insert(row);
  const { error } = await query;
  if (error) return { ok: false as const, message: error.message, code: codeFrom(error) };
  return { ok: true as const };
}

export async function signInLive(email: string, password: string) {
  const sb = await getSb();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { ok: false as const, message: error.message, code: codeFrom(error) };
  return fetchLive();
}

export async function signUpLive(email: string, password: string, fullName: string, lang: "th" | "en") {
  const sb = await getSb();
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, preferred_language: lang } },
  });
  if (error) return { ok: false as const, message: error.message, code: codeFrom(error) };
  if (!data.session) {
    return { ok: false as const, message: "confirm_email", code: "confirm_email" };
  }
  return fetchLive();
}

export async function signOutLive() {
  const sb = await getSb();
  await sb.auth.signOut();
}

export async function submitVenueLive(input: {
  nameTh: string;
  nameEn: string;
  category: Venue["category"];
  hours: Record<string, string>;
  lineId: string;
  facebookUrl: string;
  coverUrl: string;
  phone: string;
  district: string;
  address: string;
}) {
  const sb = await getSb();
  const { data, error } = await sb.rpc("submit_venue_application", {
    p_name_th: input.nameTh,
    p_name_en: input.nameEn,
    p_category: input.category,
    p_opening_hours: input.hours,
    p_line_id: input.lineId,
    p_facebook_url: input.facebookUrl,
    p_cover_image_url: input.coverUrl,
    p_phone: input.phone,
    p_district: input.district,
    p_address: input.address,
  });
  if (error) {
    const missing = /submit_venue_application|schema cache|could not find/i.test(error.message);
    if (!missing) return { ok: false as const, message: error.message, code: codeFrom(error) };
    const { data: session } = await sb.auth.getSession();
    const uid = session.session?.user.id;
    if (!uid) return { ok: false as const, message: "not_authenticated", code: "not_authenticated" };
    const slugBase = (input.nameEn || input.nameTh || "venue").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "venue";
    const { error: insertError } = await sb.from("venues").insert({
      name_th: input.nameTh || null,
      name_en: input.nameEn || null,
      slug: `${slugBase}-${crypto.randomUUID().slice(0, 6)}`,
      category: input.category,
      opening_hours: input.hours,
      line_id: input.lineId || null,
      facebook_url: input.facebookUrl || null,
      cover_image_url: input.coverUrl || null,
      phone: input.phone || null,
      district: input.district || null,
      address: input.address || null,
      status: "pending_review",
      created_by: uid,
    });
    if (insertError) return { ok: false as const, message: insertError.message, code: codeFrom(insertError) };
    return { ok: true as const };
  }
  void data;
  return { ok: true as const };
}

export type AdminVenueRow = {
  id: string;
  name_th: string | null;
  name_en: string | null;
  slug: string;
  status: string;
  plan: string | null;
  trial_ends_at: string | null;
  is_sponsored: boolean | null;
  sponsored_rank: number | null;
  created_by: string | null;
};

export async function fetchAdminVenues(): Promise<AdminVenueRow[] | null> {
  try {
    const sb = await getSb();
    const { data, error } = await sb
      .from("venues")
      .select("id,name_th,name_en,slug,status,plan,trial_ends_at,is_sponsored,sponsored_rank,created_by")
      .order("created_at", { ascending: false });
    if (error) return null;
    return (data ?? []) as AdminVenueRow[];
  } catch {
    return null;
  }
}

export async function adminSetVenueStatus(venueId: string, status: "approved" | "rejected" | "suspended", reason: string) {
  const sb = await getSb();
  const { error } = await sb.rpc("admin_set_venue_status", { p_venue_id: venueId, p_status: status, p_reason: reason || null });
  if (error) return { ok: false as const, message: error.message, code: codeFrom(error) };
  return { ok: true as const };
}

export async function adminSetSponsored(venueId: string, sponsored: boolean, rank: number | null) {
  const sb = await getSb();
  const { error } = await sb.rpc("admin_set_venue_sponsored", {
    p_venue_id: venueId,
    p_sponsored: sponsored,
    p_rank: rank,
  });
  if (error) return { ok: false as const, message: error.message, code: codeFrom(error) };
  return { ok: true as const };
}

export async function fetchThreadReadsLive(userId: string): Promise<{ venue_id: string; customer_id: string; last_read_at: string }[] | null> {
  try {
    const sb = await getSb();
    const { data, error } = await sb.from("venue_thread_reads").select("venue_id,customer_id,last_read_at").eq("user_id", userId);
    if (error) return null;
    return (data ?? []) as { venue_id: string; customer_id: string; last_read_at: string }[];
  } catch {
    return null;
  }
}

export async function markThreadReadLive(userId: string, venueId: string, customerId: string): Promise<boolean> {
  try {
    const sb = await getSb();
    const { error } = await sb.from("venue_thread_reads").upsert(
      { user_id: userId, venue_id: venueId, customer_id: customerId, last_read_at: new Date().toISOString() },
      { onConflict: "user_id,venue_id,customer_id" },
    );
    return !error;
  } catch {
    return false;
  }
}

export async function fetchWatchesLive(userId: string): Promise<string[] | null> {
  try {
    const sb = await getSb();
    const { data, error } = await sb.from("venue_watches").select("venue_id").eq("user_id", userId);
    if (error) return null;
    return (data ?? []).map((row: { venue_id: string }) => row.venue_id);
  } catch {
    return null;
  }
}

export async function setWatchLive(userId: string, venueId: string, on: boolean): Promise<boolean> {
  try {
    const sb = await getSb();
    const query = on
      ? sb.from("venue_watches").insert({ user_id: userId, venue_id: venueId })
      : sb.from("venue_watches").delete().eq("user_id", userId).eq("venue_id", venueId);
    const { error } = await query;
    return !error;
  } catch {
    return false;
  }
}
