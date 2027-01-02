import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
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
import { DEMO_CUSTOMER_ID, DEMO_MEMBERS, DEMO_STAFF_ID, STAFF_VENUE_ID, STORAGE_KEY } from "@/lib/kkn/ids";
import {
  codeFrom,
  fetchAvailableTableIds,
  fetchLive,
  fetchPublicCatalog,
  fetchThreadReadsLive,
  fetchWatchesLive,
  getSb,
  markThreadReadLive,
  setWatchLive,
  saveEventLive,
  setTableActiveLive,
  signInLive,
  signOutLive,
  signUpLive,
  submitVenueLive,
  type LiveSnapshot,
  type PublicCatalog,
} from "@/lib/kkn/live";
import { pathForView, viewFromPath } from "@/lib/kkn/paths";
import { makeSeed } from "@/lib/kkn/seed";
import type { Contact, DemoDB, DemoPersona, Lang, LoginSide, Member, NightEvent, Venue, ViewAs, VTable } from "@/lib/kkn/types";

export type View = import("@/lib/kkn/paths").AppView;

type Result = { ok: true } | { ok: false; code: string; message?: string };

type NightContextValue = {
  ready: boolean;
  catalogReady: boolean;
  authReady: boolean;
  now: Date | null;
  lang: Lang;
  setLang: (lang: Lang) => void;
  mode: "demo" | "live";
  signedIn: boolean;
  viewAs: ViewAs;
  setViewAs: (v: ViewAs) => void;
  canStaff: boolean;
  canManage: boolean;
  demoPersona: DemoPersona;
  staffVenues: Venue[];
  selectedVenueId: string | null;
  setSelectedVenueId: (id: string) => void;
  venueEvents: NightEvent[];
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
  isWatching: (venueId: string) => boolean;
  toggleWatch: (venueId: string) => Promise<void>;
  watchedIds: string[];
  freeIds: (venueId: string, start: Date, end: Date, guests: number) => Set<string>;
  loadAvailability: (venueId: string, start: Date, end: Date, guests: number) => Promise<void>;
  myBookings: () => import("@/lib/kkn/types").Booking[];
  queue: () => import("@/lib/kkn/types").Booking[];
  notices: () => import("@/lib/kkn/types").Notice[];
  unread: number;
  threads: () => { venueId: string; customerId: string; last: string; at: string; unread: number }[];
  unreadThreads: number;
  markThreadRead: (venueId: string, customerId: string) => Promise<void>;
  messagesFor: (venueId: string, customerId: string) => import("@/lib/kkn/types").ChatMsg[];
  canReview: (venueId: string) => boolean;
  submitVenue: (input: {
    nameTh: string;
    nameEn: string;
    category: import("@/lib/kkn/types").Category;
    hours: Record<string, string>;
    lineId: string;
    facebookUrl: string;
    coverUrl: string;
    phone: string;
    district: string;
    address: string;
  }) => Promise<Result>;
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
    status: "confirmed" | "rejected" | "completed" | "cancelled" | "seated" | "no_show",
    note: string | null,
    reason: string | null,
  ) => Promise<Result>;
  sendChat: (venueId: string, customerId: string, body: string) => Promise<Result>;
  saveReview: (venueId: string, rating: number, body: string) => Promise<Result>;
  markAlertsRead: () => Promise<void>;
  saveContact: (next: Contact) => Promise<Result>;
  connect: (email: string, password: string, side?: LoginSide) => Promise<Result>;
  register: (email: string, password: string, fullName?: string, phone?: string) => Promise<Result>;
  enterDemo: (side: LoginSide) => void;
  setTableActive: (tableId: string, isActive: boolean) => Promise<Result>;
  savePromo: (input: {
    id?: string;
    venueId: string;
    titleTh: string;
    titleEn: string;
    descriptionTh: string;
    descriptionEn: string;
    startAt: string;
    status: "draft" | "published" | "cancelled";
  }) => Promise<Result>;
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
const WATCH_KEY = "kkn-watch-v1";

function readWatches(): string[] {
  try {
    const raw = localStorage.getItem(WATCH_KEY);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function writeWatches(ids: string[]) {
  try {
    localStorage.setItem(WATCH_KEY, JSON.stringify(ids));
  } catch {
    /* quota or private mode */
  }
}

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
  demoPersona?: DemoPersona;
  demoTables?: VTable[];
  demoEvents?: NightEvent[];
  selectedVenueId?: string | null;
};

function isVenueAccount(role: string, members: Member[], userId: string): boolean {
  if (role === "admin" || role === "venue_owner" || role === "venue_staff") return true;
  return members.some((m) => m.user_id === userId);
}

function canManageVenue(role: string, members: Member[], userId: string, venueId: string | null): boolean {
  if (!venueId) return false;
  if (role === "admin") return true;
  return members.some((m) => m.user_id === userId && m.venue_id === venueId && (m.role === "owner" || m.role === "manager"));
}

const DEMO_CUSTOMER: Contact = { full_name: "นัฐธารัตน์ ดีเอ็นจี", phone: "0812345678" };
const READ_KEY = "kkn-thread-read-v1";

function readLocalReads(): Record<string, string> {
  try {
    const raw = localStorage.getItem(READ_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function NightProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [ready, setReady] = useState(false);
  const [catalogReady, setCatalogReady] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [lang, setLangState] = useState<Lang>("th");
  const [viewAs, setViewAs] = useState<ViewAs>("customer");
  const [mode, setMode] = useState<"demo" | "live">("demo");
  const [demo, setDemo] = useState<DemoDB>(EMPTY);
  const [demoPersona, setDemoPersona] = useState<DemoPersona>("guest");
  const [demoTables, setDemoTables] = useState<VTable[]>(TABLES);
  const [demoEventRows, setDemoEventRows] = useState<NightEvent[]>([]);
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(STAFF_VENUE_ID);
  const [live, setLive] = useState<LiveSnapshot | null>(null);
  const [catalog, setCatalog] = useState<PublicCatalog | null>(null);
  const [liveFree, setLiveFree] = useState<Record<string, string[]>>({});
  const [customer, setCustomer] = useState<Contact>({ full_name: "", phone: "" });
  const [staffContact, setStaffContact] = useState<Contact>({ full_name: "ศิริพร แสงเมือง", phone: "0890001122" });
  const [stack, setStack] = useState<View[]>([{ name: "discover" }]);
  const [banner, setBanner] = useState<string | null>(null);
  const [watches, setWatches] = useState<string[]>([]);
  const [threadReads, setThreadReads] = useState<Record<string, string>>({});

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
          setDemoPersona(blob.demoPersona === "staff" || blob.demoPersona === "customer" ? blob.demoPersona : "guest");
          setViewAs(blob.demoPersona === "staff" ? "staff" : "customer");
          if (blob.demoTables?.length) setDemoTables(blob.demoTables);
          if (blob.demoEvents?.length) setDemoEventRows(blob.demoEvents);
          if (blob.selectedVenueId) setSelectedVenueId(blob.selectedVenueId);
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
    setWatches(readWatches());
    setThreadReads(readLocalReads());
    setReady(true);
    void (async () => {
      try {
        let keepDemo = false;
        try {
          const stored = localStorage.getItem(STORAGE_KEY);
          const parsed = stored ? (JSON.parse(stored) as Blob) : null;
          keepDemo = parsed?.demoPersona === "staff" || parsed?.demoPersona === "customer";
        } catch {
          keepDemo = false;
        }
        const cached = readCatalogCache();
        if (!cancel && cached && !keepDemo) {
          setCatalog(cached);
          setMode("live");
          setCatalogReady(true);
        }
        const publicCatalog = await fetchPublicCatalog();
        if (!cancel && publicCatalog.ok && !keepDemo) {
          setCatalog(publicCatalog.catalog);
          writeCatalogCache(publicCatalog.catalog);
          setMode("live");
        }
      } catch {
        /* demo remains usable */
      } finally {
        if (!cancel) setCatalogReady(true);
      }
      try {
        const sb = await getSb();
        const { data } = await sb.auth.getSession();
        if (cancel || !data.session) return;
        const loaded = await fetchLive();
        if (cancel || !loaded.ok) return;
        setLive(loaded.snap);
        setDemoPersona("guest");
        setCatalog({
          venues: loaded.snap.venues,
          tables: loaded.snap.tables,
          events: loaded.snap.events,
          reviews: loaded.snap.reviews,
        });
        setMode("live");
        const remote = await fetchWatchesLive(loaded.snap.userId);
        if (!cancel && remote) {
          setWatches(remote);
          writeWatches(remote);
        }
        const reads = await fetchThreadReadsLive(loaded.snap.userId);
        if (!cancel && reads) {
          const next: Record<string, string> = { ...readLocalReads() };
          for (const row of reads) next[`${row.venue_id}:${row.customer_id}`] = row.last_read_at;
          setThreadReads(next);
        }
      } catch {
        /* session restore is best-effort; guarded routes wait for authReady */
      } finally {
        if (!cancel) setAuthReady(true);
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
    setDemoEventRows((rows) => (rows.length ? rows : demoEvents(now)));
  }, [ready, mode, now]);

  useEffect(() => {
    if (!ready) return;
    const blob: Blob = {
      v: 1,
      db: demo,
      lang,
      viewAs,
      customer,
      staff: staffContact,
      demoPersona,
      demoTables,
      demoEvents: demoEventRows,
      selectedVenueId,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(blob));
  }, [ready, demo, lang, viewAs, customer, staffContact, demoPersona, demoTables, demoEventRows, selectedVenueId]);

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
  const tables = mode === "live" ? (live?.tables ?? catalog?.tables ?? TABLES) : demoTables;
  const members: Member[] = mode === "live" && live ? live.members : mode === "live" ? [] : demoPersona === "staff" ? DEMO_MEMBERS : [];
  const customerActor = mode === "live" && live ? live.userId : DEMO_CUSTOMER_ID;
  const staffActor = mode === "live" && live ? live.userId : DEMO_STAFF_ID;
  const canStaff =
    mode === "live" && live
      ? isVenueAccount(live.role, live.members, live.userId)
      : mode === "demo" && demoPersona === "staff";
  const staffVenueIds = useMemo(() => {
    if (mode === "live" && live) {
      if (live.role === "admin") return (live.venues ?? []).map((v) => v.id);
      return [...new Set(live.members.filter((m) => m.user_id === live.userId).map((m) => m.venue_id))];
    }
    if (mode === "demo" && demoPersona === "staff") return [STAFF_VENUE_ID];
    return [];
  }, [mode, live, demoPersona]);
  const effectiveVenueId =
    selectedVenueId && staffVenueIds.includes(selectedVenueId) ? selectedVenueId : (staffVenueIds[0] ?? null);
  const canManage =
    mode === "demo"
      ? demoPersona === "staff" && effectiveVenueId === STAFF_VENUE_ID
      : Boolean(live && canManageVenue(live.role, live.members, live.userId, effectiveVenueId));
  const allEvents = mode === "live" ? (live?.events ?? catalog?.events ?? []) : demoEventRows.length ? demoEventRows : now ? demoEvents(now) : [];
  const events = useMemo(() => {
    return allEvents.filter((e) => (e.status ?? "published") === "published");
  }, [allEvents]);

  useEffect(() => {
    if (!ready) return;
    const next = viewFromPath(pathname, venues, customerActor);
    if (!next) return;
    setStack((current) => {
      const top = current[current.length - 1];
      if (top && JSON.stringify(top) === JSON.stringify(next)) return current;
      if (next.name === "discover" || next.name === "bookings" || next.name === "inbox" || next.name === "alerts" || next.name === "profile") {
        return [next];
      }
      return [current[0] ?? { name: "discover" }, next];
    });
  }, [ready, pathname, venues, customerActor]);

  const noticeUser = canStaff && viewAs === "staff" ? staffActor : canStaff ? staffActor : customerActor;
  const reviews = mode === "live" ? (live?.reviews ?? catalog?.reviews ?? []) : db.reviews;
  const favorites = mode === "live" && live ? live.favorites : mode === "live" ? [] : db.favorites;
  const bookings = mode === "live" && live ? live.bookings : mode === "live" ? [] : db.bookings;
  const messages = mode === "live" && live ? live.messages : mode === "live" ? [] : db.messages;
  const noticeRows = mode === "live" && live ? live.notices : mode === "live" ? [] : db.notices;

  const value: NightContextValue = {
    ready,
    catalogReady,
    authReady,
    now,
    lang,
    setLang: (next) => {
      setLangState(next);
      if (mode === "live" && live) {
        void getSb().then((sb) => sb.from("profiles").update({ preferred_language: next }).eq("id", live.userId));
      }
    },
    mode,
    signedIn: signedIn || (mode === "demo" && demoPersona !== "guest"),
    viewAs,
    setViewAs,
    canStaff,
    canManage,
    demoPersona,
    staffVenues: venues.filter((v) => staffVenueIds.includes(v.id)),
    selectedVenueId: effectiveVenueId,
    setSelectedVenueId,
    venueEvents: allEvents.filter((e) => e.venue_id === effectiveVenueId),
    selfId: customerActor,
    venues,
    tables,
    events,
    stack,
    view: stack[stack.length - 1] ?? { name: "discover" },
    open: (view) => {
      setStack((s) => [...s, view]);
      void navigate({ to: pathForView(view, venues) as never });
    },
    back: () => {
      if (typeof window !== "undefined" && window.history.length > 1) {
        window.history.back();
        return;
      }
      setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
      void navigate({ to: "/" });
    },
    tab: (name) => {
      setStack([{ name }]);
      void navigate({ to: pathForView({ name }, venues) as never });
    },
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
    isWatching: (venueId) => watches.includes(venueId),
    watchedIds: watches,
    toggleWatch: async (venueId) => {
      const on = watches.includes(venueId);
      const next = on ? watches.filter((id) => id !== venueId) : [...watches, venueId];
      setWatches(next);
      writeWatches(next);
      if (mode === "live" && live) {
        const ok = await setWatchLive(live.userId, venueId, !on);
        if (!ok) {
          /* table may not exist until the owner applies the migration; local watch still works */
        }
      }
    },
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
    myBookings: () =>
      bookings
        .filter((b) => b.customer_id === customerActor)
        .sort((a, b) => {
          const rank = (status: string) => (status === "pending" ? 0 : status === "confirmed" ? 1 : 2);
          const byStatus = rank(a.status) - rank(b.status);
          if (byStatus !== 0) return byStatus;
          return Date.parse(b.starts_at) - Date.parse(a.starts_at);
        }),
    queue: () =>
      bookings
        .filter((b) => members.some((m) => m.venue_id === b.venue_id && m.user_id === staffActor))
        .filter((b) => !effectiveVenueId || b.venue_id === effectiveVenueId)
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    notices: () => noticeRows.filter((n) => n.user_id === noticeUser),
    unread: noticeRows.filter((n) => n.user_id === noticeUser && !n.is_read).length,
    threads: () => {
      const map = new Map<string, { venueId: string; customerId: string; last: string; at: string; unread: number }>();
      const mine = members.filter((m) => m.user_id === staffActor).map((m) => m.venue_id);
      const staffInbox = canStaff;
      for (const msg of messages) {
        const visible = staffInbox ? mine.includes(msg.venue_id) || msg.customer_id === customerActor : msg.customer_id === customerActor;
        if (!visible) continue;
        const key = `${msg.venue_id}:${msg.customer_id}`;
        const prev = map.get(key);
        const readAt = threadReads[key] ? Date.parse(threadReads[key]) : 0;
        const incoming = staffInbox && mine.includes(msg.venue_id) ? msg.sender_role === "customer" : msg.sender_role === "venue";
        const unreadAdd = incoming && Date.parse(msg.created_at) > readAt ? 1 : 0;
        if (!prev || Date.parse(msg.created_at) > Date.parse(prev.at)) {
          map.set(key, {
            venueId: msg.venue_id,
            customerId: msg.customer_id,
            last: msg.body,
            at: msg.created_at,
            unread: (prev?.unread ?? 0) + unreadAdd,
          });
        } else if (unreadAdd) {
          map.set(key, { ...prev, unread: prev.unread + unreadAdd });
        }
      }
      return [...map.values()].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    },
    unreadThreads: (() => {
      let n = 0;
      const mine = members.filter((m) => m.user_id === staffActor).map((m) => m.venue_id);
      const seen = new Map<string, number>();
      for (const msg of messages) {
        const staffInbox = canStaff;
        const visible = staffInbox ? mine.includes(msg.venue_id) || msg.customer_id === customerActor : msg.customer_id === customerActor;
        if (!visible) continue;
        const key = `${msg.venue_id}:${msg.customer_id}`;
        const readAt = threadReads[key] ? Date.parse(threadReads[key]) : 0;
        const incoming = staffInbox && mine.includes(msg.venue_id) ? msg.sender_role === "customer" : msg.sender_role === "venue";
        if (incoming && Date.parse(msg.created_at) > readAt) seen.set(key, (seen.get(key) ?? 0) + 1);
      }
      for (const count of seen.values()) n += count;
      return n;
    })(),
    markThreadRead: async (venueId, customerId) => {
      const key = `${venueId}:${customerId}`;
      const at = new Date().toISOString();
      setThreadReads((prev) => {
        const next = { ...prev, [key]: at };
        try {
          localStorage.setItem(READ_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
      if (mode === "live" && live) await markThreadReadLive(live.userId, venueId, customerId);
    },
    canReview: (venueId) =>
      bookings.some(
        (b) => b.customer_id === customerActor && b.venue_id === venueId && (b.status === "seated" || b.status === "completed"),
      ),
    submitVenue: async (input) => {
      if (mode !== "live" || !live) return { ok: false, code: "not_authenticated" };
      const res = await submitVenueLive(input);
      if (!res.ok) return { ok: false, code: res.code, message: res.message };
      await reload();
      return { ok: true };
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
        const result = requestBooking(d, VENUES, demoTables, DEMO_MEMBERS, { ...input, actorId }, now ?? new Date());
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
        const result = updateBookingStatus(
          d,
          demoPersona === "staff" ? DEMO_MEMBERS : [],
          DEMO_STAFF_ID,
          bookingId,
          status,
          note,
          reason,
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
    sendChat: async (venueId, customerId, body) => {
      const asStaff = canStaff && customerId !== customerActor;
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
        const visited = live.bookings.some(
          (b) => b.customer_id === live.userId && b.venue_id === venueId && (b.status === "seated" || b.status === "completed"),
        );
        if (!visited) return { ok: false, code: "review_after_visit" };
        const { error } = await sb.from("venue_reviews").upsert(
          { venue_id: venueId, user_id: live.userId, rating, body },
          { onConflict: "venue_id,user_id" },
        );
        if (error) return { ok: false, code: codeFrom(error) === "unknown" ? "review_after_visit" : codeFrom(error), message: error.message };
        await reload();
        return { ok: true };
      }
      const visited = db.bookings.some(
        (b) => b.customer_id === DEMO_CUSTOMER_ID && b.venue_id === venueId && (b.status === "seated" || b.status === "completed"),
      );
      if (!visited) return { ok: false, code: "review_after_visit" };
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
    connect: async (email, password, side = "customer") => {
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
      setDemoPersona("guest");
      if (side === "venue") {
        if (!isVenueAccount(res.snap.role, res.snap.members, res.snap.userId)) {
          setViewAs("staff");
          return { ok: false, code: "no_venue_permission", message: "no_venue_permission" };
        }
        const ids =
          res.snap.role === "admin"
            ? res.snap.venues.map((v) => v.id)
            : [...new Set(res.snap.members.filter((m) => m.user_id === res.snap.userId).map((m) => m.venue_id))];
        setSelectedVenueId(ids[0] ?? null);
        setViewAs("staff");
        return { ok: true };
      }
      setViewAs("customer");
      setStack([{ name: "discover" }]);
      return { ok: true };
    },
    register: async (email, password, fullName, phone) => {
      const name = (fullName ?? customer.full_name).trim();
      const res = await signUpLive(email, password, name, lang);
      if (!res.ok) return { ok: false, code: res.code, message: res.message };
      if (name || phone) {
        const sb = await getSb();
        await sb.from("profiles").update({ full_name: name || null, phone: phone?.trim() || null }).eq("id", res.snap.userId);
        res.snap.fullName = name;
        res.snap.phone = phone?.trim() || "";
      }
      setLive(res.snap);
      setCatalog({
        venues: res.snap.venues,
        tables: res.snap.tables,
        events: res.snap.events,
        reviews: res.snap.reviews,
      });
      setMode("live");
      setDemoPersona("guest");
      setViewAs("customer");
      setStack([{ name: "discover" }]);
      return { ok: true };
    },
    enterDemo: (side) => {
      setMode("demo");
      setLive(null);
      void signOutLive();
      if (side === "venue") {
        setDemoPersona("staff");
        setViewAs("staff");
        setSelectedVenueId(STAFF_VENUE_ID);
        return;
      }
      setDemoPersona("customer");
      setViewAs("customer");
      setCustomer(DEMO_CUSTOMER);
      setStack([{ name: "discover" }]);
    },
    setTableActive: async (tableId, isActive) => {
      const table = tables.find((tb) => tb.id === tableId);
      if (!table) return { ok: false, code: "table_not_found" };
      if (mode === "live") {
        if (!live) return { ok: false, code: "not_authenticated" };
        if (!canManageVenue(live.role, live.members, live.userId, table.venue_id)) return { ok: false, code: "forbidden" };
        const res = await setTableActiveLive(tableId, isActive);
        if (!res.ok) return { ok: false, code: res.code, message: res.message };
        await reload();
        return { ok: true };
      }
      if (demoPersona !== "staff" || table.venue_id !== STAFF_VENUE_ID) return { ok: false, code: "forbidden" };
      setDemoTables((rows) => rows.map((tb) => (tb.id === tableId ? { ...tb, is_active: isActive } : tb)));
      return { ok: true };
    },
    savePromo: async (input) => {
      if (!input.titleTh.trim() && !input.titleEn.trim()) return { ok: false, code: "invalid_contact" };
      if (mode === "live") {
        if (!live) return { ok: false, code: "not_authenticated" };
        if (!canManageVenue(live.role, live.members, live.userId, input.venueId)) return { ok: false, code: "forbidden" };
        const res = await saveEventLive(input);
        if (!res.ok) return { ok: false, code: res.code, message: res.message };
        await reload();
        return { ok: true };
      }
      if (demoPersona !== "staff" || input.venueId !== STAFF_VENUE_ID) return { ok: false, code: "forbidden" };
      setDemoEventRows((rows) => {
        const next: NightEvent = {
          id: input.id ?? `ev-${crypto.randomUUID().slice(0, 8)}`,
          venue_id: input.venueId,
          title_th: input.titleTh.trim(),
          title_en: input.titleEn.trim(),
          description_th: input.descriptionTh.trim(),
          description_en: input.descriptionEn.trim(),
          start_at: input.startAt,
          status: input.status,
        };
        return input.id ? rows.map((ev) => (ev.id === input.id ? next : ev)) : [next, ...rows];
      });
      return { ok: true };
    },
    disconnect: async () => {
      await signOutLive();
      setLive(null);
      setDemoPersona("guest");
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
      const fresh = new Date();
      setDemo(makeSeed(fresh));
      setDemoTables(TABLES);
      setDemoEventRows(demoEvents(fresh));
      setDemoPersona("guest");
      setSelectedVenueId(STAFF_VENUE_ID);
      setMode("demo");
      setViewAs("customer");
      setLive(null);
      void signOutLive();
      setStack([{ name: "discover" }]);
    },
    tableById: (id) => tables.find((t) => t.id === id),
    venueById: (id) => venues.find((v) => v.id === id || v.slug === id),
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
