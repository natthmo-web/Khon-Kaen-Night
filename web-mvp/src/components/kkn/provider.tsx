import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { demoEvents, TABLES, VENUES, venueBlurb, venueName } from "@/lib/kkn/catalog";
import {
  availableTableIds,
  cancelBooking,
  expireOverdue,
  requestBooking,
  sendMessage,
  updateBookingStatus,
  upsertReview,
} from "@/lib/kkn/engine";
import { DEMO_CUSTOMER_ID, DEMO_MEMBERS, DEMO_STAFF_ID, STORAGE_KEY } from "@/lib/kkn/ids";
import {
  codeFrom,
  fetchAvailableTableIds,
  fetchLive,
  fetchPublicCatalog,
  getSb,
  signInLive,
  signOutLive,
  signUpLive,
  type LiveSnapshot,
  type PublicCatalog,
} from "@/lib/kkn/live";
import { makeSeed } from "@/lib/kkn/seed";
import type { Contact, DemoDB, Lang, Member, NightEvent, Venue, ViewAs, VTable } from "@/lib/kkn/types";

export type View =
  | { name: "discover" }
  | { name: "venue"; id: string }
  | { name: "bookings" }
  | { name: "inbox" }
  | { name: "thread"; venueId: string; customerId: string }
  | { name: "alerts" }
  | { name: "profile" };

type Result = { ok: true } | { ok: false; code: string; message?: string };

type NightContextValue = {
  ready: boolean;
  now: Date | null;
  lang: Lang;
  setLang: (lang: Lang) => void;
  mode: "demo" | "live";
  signedIn: boolean;
  viewAs: ViewAs;
  setViewAs: (v: ViewAs) => void;
  canStaff: boolean;
  selfId: string;
  venues: Venue[];
  tables: VTable[];
  events: NightEvent[];
  stack: View[];
  view: View;
  open: (view: View) => void;
  back: () => void;
  tab: (name: "discover" | "bookings" | "inbox" | "alerts" | "profile") => void;
  banner: string | null;
  clearBanner: () => void;
  flash: (text: string) => void;
  contact: Contact;
  customer: Contact;
  setCustomer: (c: Contact) => void;
  staffContact: Contact;
  email: string;
  liveRole: string;
  reviewsFor: (venueId: string) => { rating: number; body: string; author_name: string }[];
  ratingOf: (venueId: string) => number | null;
  isFav: (venueId: string) => boolean;
  toggleFav: (venueId: string) => Promise<void>;
  freeIds: (venueId: string, start: Date, end: Date, guests: number) => Set<string>;
  loadAvailability: (venueId: string, start: Date, end: Date, guests: number) => Promise<void>;
  myBookings: () => import("@/lib/kkn/types").Booking[];
  queue: () => import("@/lib/kkn/types").Booking[];
  notices: () => import("@/lib/kkn/types").Notice[];
  unread: number;
  threads: () => { venueId: string; customerId: string; last: string; at: string }[];
  messagesFor: (venueId: string, customerId: string) => import("@/lib/kkn/types").ChatMsg[];
  createBooking: (input: {
    tableId: string;
    startsAt: Date;
    endsAt: Date;
    guestCount: number;
    customerName: string;
    customerPhone: string;
    customerNote: string | null;
  }) => Promise<Result>;
  cancelMine: (bookingId: string) => Promise<Result>;
  setStatus: (
    bookingId: string,
    status: "confirmed" | "rejected" | "completed" | "cancelled",
    note: string | null,
    reason: string | null,
  ) => Promise<Result>;
  sendChat: (venueId: string, customerId: string, body: string) => Promise<Result>;
  saveReview: (venueId: string, rating: number, body: string) => Promise<Result>;
  markAlertsRead: () => Promise<void>;
  saveContact: (next: Contact) => Promise<Result>;
  connect: (email: string, password: string) => Promise<Result>;
  register: (email: string, password: string) => Promise<Result>;
  disconnect: () => Promise<void>;
  resetDemo: () => void;
  tableById: (id: string) => VTable | undefined;
  venueById: (id: string) => Venue | undefined;
  nameOf: (v: Venue) => string;
  blurbOf: (v: Venue) => string;
};

const Ctx = createContext<NightContextValue | null>(null);

const EMPTY: DemoDB = { bookings: [], notices: [], messages: [], favorites: [], reviews: [] };
const CATALOG_CACHE_KEY = "kkn-catalog-v1";
const CATALOG_TTL_MS = 5 * 60 * 1000;

function readCatalogCache(): PublicCatalog | null {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; catalog: PublicCatalog };
    if (!parsed?.catalog?.venues?.length || Date.now() - parsed.at > CATALOG_TTL_MS) return null;
    return parsed.catalog;
  } catch {
    return null;
  }
}

function writeCatalogCache(catalog: PublicCatalog) {
  try {
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({ at: Date.now(), catalog }));
  } catch {
    /* quota or private mode */
  }
}

type Blob = {
  v: 1;
  db: DemoDB;
  lang: Lang;
  viewAs: ViewAs;
  customer: Contact;
  staff: Contact;
};

export function NightProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [lang, setLangState] = useState<Lang>("th");
  const [viewAs, setViewAs] = useState<ViewAs>("customer");
  const [mode, setMode] = useState<"demo" | "live">("demo");
  const [demo, setDemo] = useState<DemoDB>(EMPTY);
  const [live, setLive] = useState<LiveSnapshot | null>(null);
  const [catalog, setCatalog] = useState<PublicCatalog | null>(null);
  const [liveFree, setLiveFree] = useState<Record<string, string[]>>({});
  const [customer, setCustomer] = useState<Contact>({ full_name: "นัฐธารัตน์ ดีเอ็นจี", phone: "0812345678" });
  const [staffContact, setStaffContact] = useState<Contact>({ full_name: "ศิริพร แสงเมือง", phone: "0890001122" });
  const [stack, setStack] = useState<View[]>([{ name: "discover" }]);
  const [banner, setBanner] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const loaded = await fetchLive();
    if (!loaded.ok) return loaded;
    setLive(loaded.snap);
    setCatalog({
      venues: loaded.snap.venues,
      tables: loaded.snap.tables,
      events: loaded.snap.events,
      reviews: loaded.snap.reviews,
    });
    setMode("live");
    if (loaded.snap.fullName) {
      /* name comes from snapshot */
    }
    return loaded;
  }, []);

  useEffect(() => {
    let cancel = false;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const blob = JSON.parse(raw) as Blob;
        if (blob?.v === 1 && blob.db) {
          setDemo(blob.db);
          setLangState(blob.lang === "en" ? "en" : "th");
          setViewAs(blob.viewAs === "staff" ? "staff" : "customer");
          if (blob.customer?.full_name) setCustomer(blob.customer);
          if (blob.staff?.full_name) setStaffContact(blob.staff);
        } else setDemo(makeSeed(new Date()));
      } catch {
        setDemo(makeSeed(new Date()));
      }
    } else {
      setDemo(makeSeed(new Date()));
    }
    setNow(new Date());
    setReady(true);
    void (async () => {
      try {
        const cached = readCatalogCache();
        if (!cancel && cached) {
          setCatalog(cached);
          setMode("live");
        }
        const publicCatalog = await fetchPublicCatalog();
        if (!cancel && publicCatalog.ok) {
          setCatalog(publicCatalog.catalog);
          writeCatalogCache(publicCatalog.catalog);
          setMode("live");
        }
        const sb = await getSb();
        const { data } = await sb.auth.getSession();
        if (cancel || !data.session) return;
        const loaded = await fetchLive();
        if (cancel || !loaded.ok) return;
        setLive(loaded.snap);
        setCatalog({
          venues: loaded.snap.venues,
          tables: loaded.snap.tables,
          events: loaded.snap.events,
          reviews: loaded.snap.reviews,
        });
        setMode("live");
      } catch {
        /* demo remains usable */
      }
    })();
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => {
      cancel = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!ready || mode !== "demo" || !now) return;
    setDemo((d) => expireOverdue(d, now));
  }, [ready, mode, now]);

  useEffect(() => {
    if (!ready) return;
    const blob: Blob = { v: 1, db: demo, lang, viewAs, customer, staff: staffContact };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(blob));
  }, [ready, demo, lang, viewAs, customer, staffContact]);

  useEffect(() => {
    // Signed-out visitors only need the public catalog. Realtime is for a session.
    if (mode !== "live" || !live?.userId) return;
    let dead = false;
    let channel: { unsubscribe: () => void } | null = null;
    let timer = 0;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void fetchLive().then((r) => {
          if (r.ok) setLive(r.snap);
        });
      }, 400);
    };
    void (async () => {
      const sb = await getSb();
      if (dead) return;
      const ch = sb
        .channel("kkn-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "venue_messages" }, refresh)
        .subscribe();
      channel = ch;
    })();
    return () => {
      dead = true;
      window.clearTimeout(timer);
      channel?.unsubscribe();
    };
  }, [mode, live?.userId]);

  const db = demo;
  const signedIn = Boolean(live?.userId);
  const venues = mode === "live" ? (live?.venues ?? catalog?.venues ?? VENUES) : VENUES;
  const tables = mode === "live" ? (live?.tables ?? catalog?.tables ?? TABLES) : TABLES;
  const members: Member[] = mode === "live" && live ? live.members : mode === "live" ? [] : DEMO_MEMBERS;
  const customerActor = mode === "live" && live ? live.userId : DEMO_CUSTOMER_ID;
  const staffActor = mode === "live" && live ? live.userId : DEMO_STAFF_ID;
  const canStaff = members.some((m) => m.user_id === staffActor);
  const events = useMemo(() => {
    if (mode === "live") return live?.events ?? catalog?.events ?? [];
    if (!now) return [];
    return demoEvents(now);
  }, [mode, live, catalog, now]);

  const noticeUser = viewAs === "staff" && canStaff ? staffActor : customerActor;
  const reviews = mode === "live" ? (live?.reviews ?? catalog?.reviews ?? []) : db.reviews;
  const favorites = mode === "live" && live ? live.favorites : mode === "live" ? [] : db.favorites;
  const bookings = mode === "live" && live ? live.bookings : mode === "live" ? [] : db.bookings;
  const messages = mode === "live" && live ? live.messages : mode === "live" ? [] : db.messages;
  const noticeRows = mode === "live" && live ? live.notices : mode === "live" ? [] : db.notices;

  const value: NightContextValue = {
    ready,
    now,
    lang,
    setLang: (next) => {
      setLangState(next);
      if (mode === "live" && live) {
        void getSb().then((sb) => sb.from("profiles").update({ preferred_language: next }).eq("id", live.userId));
      }
    },
    mode,
    signedIn,
    viewAs,
    setViewAs,
    canStaff,
    selfId: customerActor,
    venues,
    tables,
    events,
    stack,
    view: stack[stack.length - 1] ?? { name: "discover" },
    open: (view) => setStack((s) => [...s, view]),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    tab: (name) => setStack([{ name }]),
    banner,
    clearBanner: () => setBanner(null),
    flash: (text) => setBanner(text),
    contact: mode === "live" && live ? { full_name: live.fullName, phone: live.phone } : viewAs === "staff" ? staffContact : customer,
    customer,
    setCustomer,
    staffContact,
    email: live?.email ?? "",
    liveRole: live?.role ?? "",
    reviewsFor: (venueId) => reviews.filter((r) => r.venue_id === venueId),
    ratingOf: (venueId) => {
      const rows = reviews.filter((r) => r.venue_id === venueId);
      if (!rows.length) return null;
      return rows.reduce((s, r) => s + r.rating, 0) / rows.length;
    },
    isFav: (venueId) => favorites.some((f) => f.user_id === customerActor && f.venue_id === venueId),
    toggleFav: async (venueId) => {
      const on = favorites.some((f) => f.user_id === customerActor && f.venue_id === venueId);
      if (mode === "live") {
        if (!live) {
          setBanner(lang === "th" ? "เข้าสู่ระบบเพื่อบันทึกร้าน" : "Sign in to save venues");
          setStack((s) => [...s, { name: "profile" }]);
          return;
        }
        const sb = await getSb();
        if (on) await sb.from("favorites").delete().eq("user_id", live.userId).eq("venue_id", venueId);
        else await sb.from("favorites").insert({ user_id: live.userId, venue_id: venueId });
        await reload();
        return;
      }
      setDemo((d) => ({
        ...d,
        favorites: on
          ? d.favorites.filter((f) => !(f.user_id === DEMO_CUSTOMER_ID && f.venue_id === venueId))
          : [...d.favorites, { user_id: DEMO_CUSTOMER_ID, venue_id: venueId }],
      }));
    },
    freeIds: (venueId, start, end, guests) => {
      if (mode === "live") {
        const key = `${venueId}|${start.toISOString()}|${end.toISOString()}|${guests}`;
        const cached = liveFree[key];
        if (cached) return new Set(cached);
        return new Set(tables.filter((tb) => tb.venue_id === venueId && tb.is_active && tb.capacity >= guests).map((tb) => tb.id));
      }
      return availableTableIds({ ...db, bookings }, tables, venueId, start, end, guests, now ?? new Date());
    },
    loadAvailability: async (venueId, start, end, guests) => {
      if (mode !== "live") return;
      const ids = await fetchAvailableTableIds(venueId, start, end, guests);
      if (!ids) return;
      const key = `${venueId}|${start.toISOString()}|${end.toISOString()}|${guests}`;
      setLiveFree((prev) => ({ ...prev, [key]: [...ids] }));
    },
    myBookings: () => bookings.filter((b) => b.customer_id === customerActor).sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at)),
    queue: () =>
      bookings
        .filter((b) => members.some((m) => m.venue_id === b.venue_id && m.user_id === staffActor))
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    notices: () => noticeRows.filter((n) => n.user_id === noticeUser),
    unread: noticeRows.filter((n) => n.user_id === noticeUser && !n.is_read).length,
    threads: () => {
      const map = new Map<string, { venueId: string; customerId: string; last: string; at: string }>();
      const mine = members.filter((m) => m.user_id === staffActor).map((m) => m.venue_id);
      for (const msg of messages) {
        const visible =
          viewAs === "staff" && canStaff ? mine.includes(msg.venue_id) : msg.customer_id === customerActor;
        if (!visible) continue;
        const key = `${msg.venue_id}:${msg.customer_id}`;
        const prev = map.get(key);
        if (!prev || Date.parse(msg.created_at) > Date.parse(prev.at)) {
          map.set(key, { venueId: msg.venue_id, customerId: msg.customer_id, last: msg.body, at: msg.created_at });
        }
      }
      return [...map.values()].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    },
    messagesFor: (venueId, customerId) =>
      messages
        .filter((m) => m.venue_id === venueId && m.customer_id === customerId)
        .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)),
    createBooking: async (input) => {
      if (mode === "live") {
        if (!live) return { ok: false, code: "not_authenticated" };
        const sb = await getSb();
        const { error } = await sb.rpc("create_booking_request", {
          p_table_id: input.tableId,
          p_starts_at: input.startsAt.toISOString(),
          p_ends_at: input.endsAt.toISOString(),
          p_guest_count: input.guestCount,
          p_customer_name: input.customerName,
          p_customer_phone: input.customerPhone,
          p_customer_note: input.customerNote,
        });
        if (error) return { ok: false, code: codeFrom(error), message: error.message };
        await reload();
        return { ok: true };
      }
      const actorId = DEMO_CUSTOMER_ID;
      let code = "";
      setDemo((d) => {
        const result = requestBooking(d, VENUES, TABLES, DEMO_MEMBERS, { ...input, actorId }, now ?? new Date());
        if (!result.ok) {
          code = result.code;
          return d;
        }
        code = "";
        return result.db;
      });
      return code ? { ok: false, code } : { ok: true };
    },
    cancelMine: async (bookingId) => {
      if (mode === "live") {
        const sb = await getSb();
        const { error } = await sb.rpc("cancel_booking", { p_booking_id: bookingId, p_reason: null });
        if (error) return { ok: false, code: codeFrom(error), message: error.message };
        await reload();
        return { ok: true };
      }
      let code = "";
      setDemo((d) => {
        const result = cancelBooking(d, DEMO_MEMBERS, DEMO_CUSTOMER_ID, bookingId, now ?? new Date());
        if (!result.ok) {
          code = result.code;
          return d;
        }
        code = "";
        return result.db;
      });
      return code ? { ok: false, code } : { ok: true };
    },
    setStatus: async (bookingId, status, note, reason) => {
      if (mode === "live") {
        const sb = await getSb();
        const { error } = await sb.rpc("update_booking_status", {
          p_booking_id: bookingId,
          p_new_status: status,
          p_note: note,
          p_rejection_reason: reason,
        });
        if (error) return { ok: false, code: codeFrom(error), message: error.message };
        await reload();
        return { ok: true };
      }
      let code = "";
      setDemo((d) => {
        const result = updateBookingStatus(d, DEMO_MEMBERS, DEMO_STAFF_ID, bookingId, status, note, reason, now ?? new Date());
        if (!result.ok) {
          code = result.code;
          return d;
        }
        code = "";
        return result.db;
      });
      return code ? { ok: false, code } : { ok: true };
    },
    sendChat: async (venueId, customerId, body) => {
      const asStaff = viewAs === "staff" && canStaff;
      if (mode === "live") {
        if (!live) return { ok: false, code: "not_authenticated" };
        const sb = await getSb();
        const { error } = await sb.from("venue_messages").insert({
          venue_id: venueId,
          user_id: live.userId,
          sender_role: asStaff ? "venue" : "customer",
          body: body.trim(),
          customer_id: asStaff ? customerId : live.userId,
        });
        if (error) return { ok: false, code: codeFrom(error), message: error.message };
        await reload();
        return { ok: true };
      }
      let code = "";
      setDemo((d) => {
        const result = sendMessage(
          d,
          DEMO_MEMBERS,
          VENUES.some((v) => v.id === venueId),
          {
            actorId: asStaff ? DEMO_STAFF_ID : DEMO_CUSTOMER_ID,
            venueId,
            customerId: asStaff ? customerId : DEMO_CUSTOMER_ID,
            senderRole: asStaff ? "venue" : "customer",
            body,
          },
          now ?? new Date(),
        );
        if (!result.ok) {
          code = result.code;
          return d;
        }
        code = "";
        return result.db;
      });
      return code ? { ok: false, code } : { ok: true };
    },
    saveReview: async (venueId, rating, body) => {
      if (mode === "live") {
        if (!live) return { ok: false, code: "not_authenticated" };
        const sb = await getSb();
        const { error } = await sb.from("venue_reviews").upsert(
          { venue_id: venueId, user_id: live.userId, rating, body },
          { onConflict: "venue_id,user_id" },
        );
        if (error) return { ok: false, code: codeFrom(error), message: error.message };
        await reload();
        return { ok: true };
      }
      setDemo((d) =>
        upsertReview(
          d,
          { venueId, userId: DEMO_CUSTOMER_ID, rating, body, authorName: customer.full_name || "คุณ" },
          now ?? new Date(),
        ),
      );
      return { ok: true };
    },
    markAlertsRead: async () => {
      if (mode === "live" && live) {
        const sb = await getSb();
        await sb.from("notifications").update({ is_read: true }).eq("user_id", live.userId).eq("is_read", false);
        await reload();
        return;
      }
      setDemo((d) => ({
        ...d,
        notices: d.notices.map((n) => (n.user_id === noticeUser ? { ...n, is_read: true } : n)),
      }));
    },
    saveContact: async (next) => {
      if (mode === "live" && live) {
        const sb = await getSb();
        const { error } = await sb.from("profiles").update({ full_name: next.full_name, phone: next.phone, preferred_language: lang }).eq("id", live.userId);
        if (error) return { ok: false, code: codeFrom(error), message: error.message };
        setLive({ ...live, fullName: next.full_name, phone: next.phone });
        return { ok: true };
      }
      if (viewAs === "staff") setStaffContact(next);
      else setCustomer(next);
      return { ok: true };
    },
    connect: async (email, password) => {
      const res = await signInLive(email, password);
      if (!res.ok) return { ok: false, code: res.code, message: res.message };
      setLive(res.snap);
      setCatalog({
        venues: res.snap.venues,
        tables: res.snap.tables,
        events: res.snap.events,
        reviews: res.snap.reviews,
      });
      setMode("live");
      setViewAs("customer");
      setStack([{ name: "discover" }]);
      return { ok: true };
    },
    register: async (email, password) => {
      const res = await signUpLive(email, password, customer.full_name, lang);
      if (!res.ok) return { ok: false, code: res.code, message: res.message };
      setLive(res.snap);
      setCatalog({
        venues: res.snap.venues,
        tables: res.snap.tables,
        events: res.snap.events,
        reviews: res.snap.reviews,
      });
      setMode("live");
      setStack([{ name: "discover" }]);
      return { ok: true };
    },
    disconnect: async () => {
      await signOutLive();
      setLive(null);
      setViewAs("customer");
      setStack([{ name: "discover" }]);
      const publicCatalog = await fetchPublicCatalog();
      if (publicCatalog.ok) {
        setCatalog(publicCatalog.catalog);
        setMode("live");
      } else {
        setMode("demo");
      }
    },
    resetDemo: () => {
      setDemo(makeSeed(new Date()));
      setMode("demo");
      setViewAs("customer");
      setLive(null);
      void signOutLive();
      setStack([{ name: "discover" }]);
    },
    tableById: (id) => tables.find((t) => t.id === id),
    venueById: (id) => venues.find((v) => v.id === id),
    nameOf: (v) => venueName(v, lang),
    blurbOf: (v) => venueBlurb(v, lang),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNight(): NightContextValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("NightProvider missing");
  return ctx;
}
