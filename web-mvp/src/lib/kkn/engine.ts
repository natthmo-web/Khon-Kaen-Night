import { bkkYmd, hoursMissing, normalizeHours, weekdayKey } from "./time";
import type { Booking, BookingStatus, ChatMsg, DemoDB, Hours, Member, Notice, Review, Venue, VTable } from "./types";

export const HOLD_MINUTES = 60;

export type Fail = { ok: false; code: string };
export type Ok = { ok: true; db: DemoDB; booking?: Booking };

function uid(prefix: string): string {
  const hex = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  return `${prefix}-${hex}`;
}

function refCode(): string {
  return `KKN-${crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}

function fail(code: string): Fail {
  return { ok: false, code };
}

export function venueIsOpen(hours: Hours | null | undefined, start: Date, end: Date): boolean {
  const normalized = normalizeHours(hours);
  if (hoursMissing(normalized)) return false;
  const vS = start.getTime();
  const vE = end.getTime();
  if (!(vE > vS)) return false;
  const startYmd = bkkYmd(start);
  const prev = bkkYmd(new Date(new Date(`${startYmd}T12:00:00+07:00`).getTime() - 86_400_000));
  for (const day of [prev, startYmd]) {
    const windows = normalized[weekdayKey(day)] ?? [];
    for (const w of windows) {
      const o = Date.parse(`${day}T${w.open}:00+07:00`);
      let c = Date.parse(`${day}T${w.close}:00+07:00`);
      if (Number.isNaN(o) || Number.isNaN(c)) continue;
      if (c <= o) c += 86_400_000;
      if (vS >= o && vE <= c) return true;
    }
  }
  return false;
}

function notice(userId: string, type: string, bookingId: string | null, now: Date): Notice {
  return {
    id: uid("nt"),
    user_id: userId,
    title: `notif.${type}.title`,
    body: `notif.${type}.body`,
    type,
    related_booking_id: bookingId,
    is_read: false,
    created_at: now.toISOString(),
  };
}

function blocks(b: Booking, now: Date): boolean {
  if (b.status === "confirmed" || b.status === "seated") return true;
  if (b.status === "pending" && b.hold_expires_at && new Date(b.hold_expires_at).getTime() > now.getTime()) {
    return true;
  }
  return false;
}

function overlaps(a0: number, a1: number, b0: number, b1: number): boolean {
  return a0 < b1 && b0 < a1;
}

export function expireOverdue(db: DemoDB, now: Date): DemoDB {
  let changed = false;
  const notices = [...db.notices];
  const bookings = db.bookings.map((b) => {
    if (b.status === "pending" && b.hold_expires_at && new Date(b.hold_expires_at).getTime() <= now.getTime()) {
      changed = true;
      notices.unshift(notice(b.customer_id, "booking_expired", b.id, now));
      return { ...b, status: "expired" as const };
    }
    return b;
  });
  if (!changed) return db;
  return { ...db, bookings, notices };
}

export function isMember(members: Member[], venueId: string, userId: string): boolean {
  return members.some((m) => m.venue_id === venueId && m.user_id === userId);
}

export type RequestInput = {
  actorId: string;
  tableId: string;
  startsAt: Date;
  endsAt: Date;
  guestCount: number;
  customerName: string;
  customerPhone: string;
  customerNote: string | null;
};

export function requestBooking(
  db: DemoDB,
  venues: Venue[],
  tables: VTable[],
  members: Member[],
  input: RequestInput,
  now: Date,
): Ok | Fail {
  if (!input.actorId) return fail("not_authenticated");
  const start = input.startsAt.getTime();
  const end = input.endsAt.getTime();
  if (!(end > start) || end - start > 12 * 3600 * 1000 || start <= now.getTime()) return fail("invalid_interval");
  if (!input.customerName.trim() || !input.customerPhone.trim()) return fail("invalid_contact");
  const table = tables.find((t) => t.id === input.tableId && t.is_active);
  if (!table) return fail("table_not_found");
  const venue = venues.find((v) => v.id === table.venue_id && v.status === "approved");
  if (!venue) return fail("venue_not_available");
  if (input.guestCount < 1 || input.guestCount > table.capacity) return fail("guest_count_exceeds_capacity");
  if (hoursMissing(venue.opening_hours)) return fail("hours_missing");
  if (!venueIsOpen(venue.opening_hours, input.startsAt, input.endsAt)) return fail("venue_closed");
  let plan = venue.plan;
  if (plan === "trial" && venue.trial_ends_at && new Date(venue.trial_ends_at).getTime() <= now.getTime()) {
    plan = "expired";
  }
  if (plan === "expired") return fail("trial_expired");

  const expired = expireOverdue(db, now);
  const clash = expired.bookings.some(
    (b) => b.table_id === table.id && blocks(b, now) && overlaps(start, end, Date.parse(b.starts_at), Date.parse(b.ends_at)),
  );
  if (clash) return fail("table_unavailable");

  const booking: Booking = {
    id: uid("bk"),
    booking_reference: refCode(),
    customer_id: input.actorId,
    venue_id: venue.id,
    table_id: table.id,
    booking_date: bkkYmd(input.startsAt),
    starts_at: input.startsAt.toISOString(),
    ends_at: input.endsAt.toISOString(),
    guest_count: input.guestCount,
    customer_name: input.customerName.trim(),
    customer_phone: input.customerPhone.trim(),
    customer_note: input.customerNote?.trim() ? input.customerNote.trim() : null,
    status: "pending",
    venue_note: null,
    rejection_reason: null,
    hold_expires_at: new Date(now.getTime() + HOLD_MINUTES * 60 * 1000).toISOString(),
    created_at: now.toISOString(),
  };
  const notices = [...expired.notices];
  notices.unshift(notice(input.actorId, "booking_request_sent", booking.id, now));
  for (const m of members.filter((m) => m.venue_id === venue.id)) {
    notices.unshift(notice(m.user_id, "booking_requested", booking.id, now));
  }
  return { ok: true, booking, db: { ...expired, bookings: [booking, ...expired.bookings], notices } };
}

export function cancelBooking(db: DemoDB, members: Member[], actorId: string, bookingId: string, now: Date): Ok | Fail {
  if (!actorId) return fail("not_authenticated");
  const current = db.bookings.find((b) => b.id === bookingId && b.customer_id === actorId);
  if (!current) return fail("booking_not_found");
  if (current.status !== "pending" && current.status !== "confirmed") return fail("not_cancellable");
  if (current.status === "confirmed" && Date.parse(current.starts_at) < now.getTime() + 2 * 3600 * 1000) {
    return fail("cancellation_window_closed");
  }
  const next: Booking = { ...current, status: "cancelled", hold_expires_at: null };
  const notices = [...db.notices];
  for (const m of members.filter((m) => m.venue_id === current.venue_id)) {
    notices.unshift(notice(m.user_id, "booking_cancelled", current.id, now));
  }
  return {
    ok: true,
    booking: next,
    db: { ...db, bookings: db.bookings.map((b) => (b.id === next.id ? next : b)), notices },
  };
}

export function updateBookingStatus(
  db: DemoDB,
  members: Member[],
  actorId: string,
  bookingId: string,
  nextStatus: BookingStatus,
  venueNote: string | null,
  rejectionReason: string | null,
  now: Date,
): Ok | Fail {
  if (!actorId) return fail("not_authenticated");
  const current = db.bookings.find((b) => b.id === bookingId);
  if (!current) return fail("booking_not_found");
  if (!isMember(members, current.venue_id, actorId)) return fail("forbidden");
  const okMove =
    (current.status === "pending" && (nextStatus === "confirmed" || nextStatus === "rejected")) ||
    (current.status === "confirmed" &&
      (nextStatus === "seated" || nextStatus === "no_show" || nextStatus === "completed" || nextStatus === "cancelled")) ||
    (current.status === "seated" && (nextStatus === "completed" || nextStatus === "cancelled"));
  if (!okMove) return fail("invalid_status_transition");
  if (current.status === "pending" && current.hold_expires_at && Date.parse(current.hold_expires_at) <= now.getTime()) {
    return fail("booking_expired");
  }
  if (nextStatus === "rejected" && !rejectionReason?.trim()) return fail("rejection_reason_required");
  const next: Booking = {
    ...current,
    status: nextStatus,
    hold_expires_at: null,
    venue_note: venueNote?.trim() ? venueNote.trim() : current.venue_note,
    rejection_reason: nextStatus === "rejected" ? rejectionReason!.trim() : current.rejection_reason,
  };
  const notices = [notice(current.customer_id, `booking_${nextStatus}`, current.id, now), ...db.notices];
  return {
    ok: true,
    booking: next,
    db: { ...db, bookings: db.bookings.map((b) => (b.id === next.id ? next : b)), notices },
  };
}

export function availableTableIds(db: DemoDB, tables: VTable[], venueId: string, start: Date, end: Date, guests: number, now: Date): Set<string> {
  const fresh = expireOverdue(db, now);
  const ids = new Set<string>();
  for (const table of tables) {
    if (table.venue_id !== venueId || !table.is_active || table.capacity < guests) continue;
    const clash = fresh.bookings.some(
      (b) =>
        b.table_id === table.id &&
        blocks(b, now) &&
        overlaps(start.getTime(), end.getTime(), Date.parse(b.starts_at), Date.parse(b.ends_at)),
    );
    if (!clash) ids.add(table.id);
  }
  return ids;
}

export function sendMessage(
  db: DemoDB,
  members: Member[],
  venueOk: boolean,
  input: { actorId: string; venueId: string; customerId: string; senderRole: "customer" | "venue"; body: string },
  now: Date,
): Ok | Fail {
  const body = input.body.trim();
  if (body.length < 1 || body.length > 2000) return fail("invalid_message");
  if (!venueOk) return fail("venue_not_available");
  if (input.senderRole === "customer") {
    if (input.actorId !== input.customerId) return fail("forbidden");
  } else if (!isMember(members, input.venueId, input.actorId)) {
    return fail("forbidden");
  }
  const msg: ChatMsg = {
    id: uid("msg"),
    venue_id: input.venueId,
    user_id: input.actorId,
    sender_role: input.senderRole,
    body,
    created_at: now.toISOString(),
    customer_id: input.customerId,
  };
  const notices = [...db.notices];
  if (input.senderRole === "customer") {
    for (const m of members.filter((row) => row.venue_id === input.venueId && row.user_id !== input.actorId)) {
      notices.unshift(notice(m.user_id, "message_from_customer", null, now));
    }
  } else {
    notices.unshift(notice(input.customerId, "message_from_venue", null, now));
  }
  return { ok: true, db: { ...db, messages: [...db.messages, msg], notices } };
}

export function upsertReview(
  db: DemoDB,
  input: { id?: string; venueId: string; userId: string; rating: number; body: string; authorName: string },
  now: Date,
): DemoDB {
  const rating = Math.min(5, Math.max(1, Math.round(input.rating)));
  const existing = db.reviews.find((r) => r.venue_id === input.venueId && r.user_id === input.userId);
  const review: Review = {
    id: existing?.id ?? input.id ?? uid("rv"),
    venue_id: input.venueId,
    user_id: input.userId,
    rating,
    body: input.body.trim(),
    created_at: now.toISOString(),
    author_name: input.authorName,
  };
  const reviews = existing
    ? db.reviews.map((r) => (r.id === existing.id ? review : r))
    : [review, ...db.reviews];
  return { ...db, reviews };
}
