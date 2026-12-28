import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bell,
  ChevronLeft,
  Clock,
  Heart,
  MapPin,
  MessageSquare,
  Search,
  Send,
  Star,
  UserRound,
} from "lucide-react";
import { Button, Field, TextArea } from "@/components/ui/button";
import { NightProvider, useNight, type View } from "@/components/kkn/provider";
import type { CopyKey } from "@/lib/kkn/i18n";
import { t, translateKey } from "@/lib/kkn/i18n";
import { addDaysYmd, atBkk, bkkYmd, defaultNight, formatClock, formatDay, formatWhen, hoursLabel, START_SLOTS } from "@/lib/kkn/time";
import { venueIsOpen } from "@/lib/kkn/engine";
import { bookingChatSummary, lineChatUrl, messengerChatUrl } from "@/lib/kkn/chat";
import type { Booking, BookingStatus, Venue } from "@/lib/kkn/types";
import { cn } from "@/lib/cn";

function tabOf(view: View): View["name"] {
  if (view.name === "venue") return "discover";
  if (view.name === "thread") return "inbox";
  return view.name;
}

export function NightApp() {
  return (
    <NightProvider>
      <Frame />
    </NightProvider>
  );
}

function Frame() {
  const n = useNight();
  return (
    <div className="bg-bg text-fg lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1fr)_440px_minmax(0,1fr)]">
      <aside className="hidden h-dvh flex-col justify-between px-12 py-14 lg:flex">
        <div>
          <p className="text-xs font-medium tracking-widest text-muted">KHON KAEN</p>
          <h1 className="mt-4 max-w-md text-4xl font-medium tracking-tight">{t(n.lang, "asideTitle")}</h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">{t(n.lang, "asideBody")}</p>
        </div>
        <p className="text-xs text-faint">{t(n.lang, "asideMeta")}</p>
      </aside>
      <Phone />
      <div className="hidden lg:block" />
    </div>
  );
}

function Phone() {
  const n = useNight();
  const locked = n.view.name === "thread";
  return (
    <div className="relative mx-auto flex h-dvh w-full max-w-[440px] flex-col overflow-x-hidden bg-transparent lg:border-x lg:border-white/10">
      <header className="glass sticky top-0 z-20 shrink-0 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-base font-medium">{t(n.lang, "appName")}</p>
            <p className="text-xs text-faint">
              {n.mode === "live" ? (n.signedIn ? t(n.lang, "liveFoot") : t(n.lang, "liveGuestFoot")) : t(n.lang, "demoFoot")}
            </p>
          </div>
          <div className="flex h-11 shrink-0 overflow-hidden rounded-md border border-line">
            <button
              className={cn("px-3 text-xs font-medium", n.lang === "th" ? "bg-champagne text-ink" : "text-muted")}
              onClick={() => n.setLang("th")}
              type="button"
            >
              TH
            </button>
            <button
              className={cn("px-3 text-xs font-medium", n.lang === "en" ? "bg-champagne text-ink" : "text-muted")}
              onClick={() => n.setLang("en")}
              type="button"
            >
              EN
            </button>
          </div>
        </div>
        {n.canStaff ? (
          <div className="mt-3 grid h-11 grid-cols-2 rounded-md bg-panel p-1">
            <button
              type="button"
              className={cn("rounded-sm text-sm font-medium", n.viewAs === "customer" ? "bg-champagne text-ink" : "text-muted")}
              onClick={() => n.setViewAs("customer")}
            >
              {t(n.lang, "customer")}
            </button>
            <button
              type="button"
              className={cn("rounded-sm text-sm font-medium", n.viewAs === "staff" ? "bg-violet text-fg" : "text-muted")}
              onClick={() => n.setViewAs("staff")}
            >
              {t(n.lang, "staff")}
            </button>
          </div>
        ) : null}
        {n.banner ? (
          <p className="mt-3 rounded-md bg-panel-2 px-3 py-2 text-sm text-fg" role="status">
            {n.banner}
          </p>
        ) : null}
      </header>
      <main className={cn("min-h-0 flex-1", locked ? "flex flex-col overflow-hidden" : "overflow-y-auto overflow-x-hidden")}>
        <Screen />
      </main>
      <nav className="glass-bar z-20 mx-3 mb-[max(0.5rem,env(safe-area-inset-bottom))] grid shrink-0 grid-cols-5 rounded-2xl">
        <NavButton id="discover" label={t(n.lang, "navVenues")} icon={<Search className="size-5" />} />
        <NavButton id="bookings" label={t(n.lang, "navBooks")} icon={<Clock className="size-5" />} />
        <NavButton id="inbox" label={t(n.lang, "navChat")} icon={<MessageSquare className="size-5" />} />
        <NavButton id="alerts" label={t(n.lang, "navAlerts")} icon={<Bell className="size-5" />} badge={n.unread} />
        <NavButton id="profile" label={t(n.lang, "navMe")} icon={<UserRound className="size-5" />} />
      </nav>
    </div>
  );
}

function NavButton({
  id,
  label,
  icon,
  badge,
}: {
  id: "discover" | "bookings" | "inbox" | "alerts" | "profile";
  label: string;
  icon: ReactNode;
  badge?: number;
}) {
  const n = useNight();
  const on = tabOf(n.view) === id;
  return (
    <button type="button" className={cn("relative flex h-16 flex-col items-center justify-center gap-1 text-xs", on ? "text-champagne" : "text-faint")} onClick={() => n.tab(id)}>
      {icon}
      <span>{label}</span>
      {badge ? (
        <span className="absolute top-2 right-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne px-1 text-xs font-medium text-ink tabular-nums">
          {badge > 9 ? "9+" : badge}
        </span>
      ) : null}
    </button>
  );
}

function Screen() {
  const n = useNight();
  if (n.view.name === "venue") return <VenueScreen id={n.view.id} />;
  if (n.view.name === "bookings") return <BookingsScreen />;
  if (n.view.name === "inbox") return <InboxScreen />;
  if (n.view.name === "thread") return <ThreadScreen venueId={n.view.venueId} customerId={n.view.customerId} />;
  if (n.view.name === "alerts") return <AlertsScreen />;
  if (n.view.name === "profile") return <ProfileScreen />;
  return <DiscoverScreen />;
}

function DiscoverScreen() {
  const n = useNight();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const cats = ["all", "pub", "bar", "nightclub", "lounge", "live_music", "restaurant", "entertainment"] as const;
  const list = n.venues.filter((v) => {
    if (cat !== "all" && v.category !== cat) return false;
    const hay = `${v.name_th} ${v.name_en} ${v.district} ${v.address}`.toLowerCase();
    return hay.includes(q.trim().toLowerCase());
  });
  const sponsored = [...n.venues]
    .filter((v) => v.is_sponsored)
    .sort((a, b) => (a.sponsored_rank ?? 99) - (b.sponsored_rank ?? 99));
  return (
    <div className="px-4 py-4">
      {sponsored.length > 0 ? (
        <section className="mb-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium">{t(n.lang, "sponsoredTitle")}</h2>
            <span className="rounded-md bg-panel px-2 py-1 text-[11px] tracking-wide text-muted uppercase">
              {t(n.lang, "sponsoredBadge")}
            </span>
          </div>
          <p className="mb-3 text-xs text-faint">{t(n.lang, "sponsoredHint")}</p>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {sponsored.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => n.open({ name: "venue", id: v.id })}
                className="glass-card w-40 shrink-0 overflow-hidden rounded-lg text-left"
              >
                <img src={v.cover} alt="" className="h-24 w-full object-cover" />
                <div className="p-3">
                  <p className="truncate text-sm font-medium">{n.nameOf(v)}</p>
                  <p className="mt-1 text-[11px] text-champagne">{t(n.lang, "sponsoredBadge")}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}
      <label className="relative block">
        <Search className="pointer-events-none absolute top-3 left-3 size-5 text-faint" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t(n.lang, "search")}
          className="h-11 w-full rounded-md border border-line bg-panel pr-3 pl-10 text-sm outline-none placeholder:text-faint focus:border-champagne"
        />
      </label>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
        {cats.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={cn(
              "h-11 shrink-0 rounded-md px-3 text-sm",
              cat === c ? "bg-champagne text-ink" : "bg-panel text-muted",
            )}
          >
            {c === "all" ? t(n.lang, "all") : t(n.lang, `cat_${c}` as CopyKey)}
          </button>
        ))}
      </div>
      <section className="mt-5">
        <h2 className="text-sm font-medium text-muted">{t(n.lang, "tonight")}</h2>
        {n.events.length === 0 ? (
          <p className="mt-2 text-sm text-faint">{n.now ? t(n.lang, "noEvents") : "…"}</p>
        ) : (
          <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
            {n.events.map((ev) => {
              const venue = n.venueById(ev.venue_id);
              if (!venue) return null;
              const title = n.lang === "th" ? ev.title_th || ev.title_en : ev.title_en || ev.title_th;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => n.open({ name: "venue", id: venue.id })}
                  className="glass-card w-44 shrink-0 rounded-lg p-3 text-left"
                >
                  <p className="truncate text-sm font-medium">{title}</p>
                  <p className="mt-1 truncate text-xs text-muted">{n.nameOf(venue)}</p>
                  <p className="mt-2 text-xs text-champagne tabular-nums">{formatWhen(ev.start_at, n.lang)}</p>
                </button>
              );
            })}
          </div>
        )}
      </section>
      <div className="mt-5 grid gap-4">
        {list.length === 0 ? <p className="text-sm text-muted">{t(n.lang, "emptyVenues")}</p> : null}
        {list.map((v) => (
          <VenueCard key={v.id} venue={v} />
        ))}
      </div>
    </div>
  );
}

function VenueCard({ venue }: { venue: Venue }) {
  const n = useNight();
  const open = n.now ? venueIsOpen(venue.opening_hours, n.now, new Date(n.now.getTime() + 60_000)) : null;
  const rating = n.ratingOf(venue.id);
  return (
    <button type="button" onClick={() => n.open({ name: "venue", id: venue.id })} className="glass-card overflow-hidden rounded-xl text-left">
      <img src={venue.cover} alt={n.nameOf(venue)} className="h-44 w-full object-cover" />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-medium">{n.nameOf(venue)}</h3>
            <p className="truncate text-sm text-muted">{n.lang === "th" ? venue.name_en : venue.name_th}</p>
          </div>
          <span className="shrink-0 text-sm text-champagne tabular-nums">{"฿".repeat(venue.price_level)}</span>
        </div>
        <p className="mt-2 flex items-center gap-2 text-xs text-faint">
          <MapPin className="size-3.5" />
          <span className="truncate">{venue.district}</span>
          <span>·</span>
          <span>{t(n.lang, `cat_${venue.category}` as CopyKey)}</span>
          {open === null ? null : (
            <span className={open ? "text-ok" : "text-bad"}>{open ? t(n.lang, "open") : t(n.lang, "closed")}</span>
          )}
        </p>
        {rating !== null ? (
          <p className="mt-2 flex items-center gap-1 text-xs text-muted tabular-nums">
            <Star className="size-3.5 text-champagne" />
            {rating.toFixed(1)}
          </p>
        ) : null}
      </div>
    </button>
  );
}

function VenueScreen({ id }: { id: string }) {
  const n = useNight();
  const venue = n.venueById(id);
  const base = n.now ?? new Date("2026-12-28T06:00:00.000Z");
  const def = defaultNight(base);
  const [ymd, setYmd] = useState(def.ymd);
  const [hm, setHm] = useState(def.hm);
  const [hours, setHours] = useState(2);
  const [guests, setGuests] = useState(2);
  const [tableId, setTableId] = useState<string | null>(null);
  const [name, setName] = useState(n.mode === "live" ? n.contact.full_name : n.customer.full_name);
  const [phone, setPhone] = useState(n.mode === "live" ? n.contact.phone : n.customer.phone);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState("");
  const [stars, setStars] = useState(5);

  const tables = n.tables.filter((tb) => tb.venue_id === id);
  const start = atBkk(ymd, hm);
  const end = new Date(start.getTime() + hours * 3600 * 1000);
  const free = useMemo(() => (venue ? n.freeIds(venue.id, start, end, guests) : new Set<string>()), [n, venue, start.getTime(), end.getTime(), guests]);
  useEffect(() => {
    if (!venue) return;
    const handle = window.setTimeout(() => {
      void n.loadAvailability(venue.id, start, end, guests);
    }, 280);
    return () => window.clearTimeout(handle);
  }, [n, venue, start.getTime(), end.getTime(), guests]);
  const picked = tables.find((tb) => tb.id === tableId) ?? null;

  if (!venue) {
    return (
      <div className="p-4">
        <Back />
        <p className="text-sm text-muted">{t(n.lang, "emptyVenues")}</p>
      </div>
    );
  }

  const days = n.now ? Array.from({ length: 7 }, (_, i) => addDaysYmd(bkkYmd(n.now as Date), i)) : [ymd];
  const fav = n.isFav(venue.id);

  async function submit() {
    if (n.mode === "live" && !n.signedIn) {
      setErr(t(n.lang, "err.not_authenticated"));
      n.tab("profile");
      n.flash(t(n.lang, "signInToBook"));
      return;
    }
    if (!picked) {
      setErr(t(n.lang, "needTable"));
      return;
    }
    setBusy(true);
    const res = await n.createBooking({
      tableId: picked.id,
      startsAt: start,
      endsAt: end,
      guestCount: guests,
      customerName: name,
      customerPhone: phone,
      customerNote: note,
    });
    setBusy(false);
    if (!res.ok) {
      setErr(knownErr(n.lang, res.code, res.message));
      return;
    }
    setErr(null);
    n.flash(t(n.lang, "banner_requested"));
    n.tab("bookings");
  }

  return (
    <div className="pb-6">
      <div className="relative">
        <img src={venue.cover} alt="" className="h-52 w-full object-cover" />
        <div className="absolute top-3 left-3">
          <Back overlay />
        </div>
      </div>
      <div className="px-4 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-medium tracking-tight">{n.nameOf(venue)}</h2>
            <p className="text-sm text-muted">{n.lang === "th" ? venue.name_en : venue.name_th}</p>
          </div>
          <button type="button" className="flex h-11 items-center gap-1 rounded-md bg-panel px-3 text-sm" onClick={() => void n.toggleFav(venue.id)}>
            <Heart className={cn("size-4", fav ? "fill-champagne text-champagne" : "text-muted")} />
            {fav ? t(n.lang, "unfavorite") : t(n.lang, "favorite")}
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted">{n.blurbOf(venue)}</p>
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-faint">
          <span>{venue.district}</span>
          <span className="tabular-nums">{hoursLabel(venue.opening_hours, ymd)}</span>
          <span className="text-champagne">{"฿".repeat(venue.price_level)}</span>
          {venue.plan === "trial" ? <span className="text-warn">{t(n.lang, "trial")}</span> : null}
          {venue.plan === "expired" ? <span className="text-bad">{t(n.lang, "trialOff")}</span> : null}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {venue.facilities.map((f) => (
            <span key={f} className="rounded-md bg-panel px-2 py-1 text-xs text-muted">
              {t(n.lang, `fac_${f}` as CopyKey)}
            </span>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <a
            className="flex h-11 items-center justify-center rounded-md border border-line text-sm"
            href={`https://www.google.com/maps/search/?api=1&query=${venue.latitude},${venue.longitude}`}
            target="_blank"
            rel="noreferrer"
          >
            {t(n.lang, "map")}
          </a>
          <Button
            variant="quiet"
            size="full"
            onClick={() => {
              if (n.mode === "live" && !n.signedIn) {
                n.flash(t(n.lang, "signInToBook"));
                n.tab("profile");
                return;
              }
              if (n.viewAs === "staff") n.tab("inbox");
              else n.open({ name: "thread", venueId: venue.id, customerId: n.selfId });
            }}
          >
            {t(n.lang, "chat")}
          </Button>
        </div>
        <ChatHandoff
          venue={venue}
          startsAt={start}
          tableName={picked?.name}
          guests={guests}
          customerName={name}
        />

        <h3 className="mt-6 text-sm font-medium">{t(n.lang, "floor")}</h3>
        <p className="mt-1 text-xs text-faint">{t(n.lang, "selectTable")}</p>
        <div className="relative mt-3 aspect-[5/4] overflow-hidden rounded-lg bg-panel-2">
          {tables.map((tb) => {
            const isFree = free.has(tb.id);
            const on = tableId === tb.id;
            return (
              <button
                key={tb.id}
                type="button"
                disabled={!isFree}
                onClick={() => {
                  setTableId(tb.id);
                  if (guests > tb.capacity) setGuests(tb.capacity);
                }}
                className={cn(
                  "absolute flex flex-col items-center justify-center border text-xs font-medium",
                  tb.shape === "round" ? "rounded-full" : "rounded-md",
                  on ? "border-champagne bg-champagne text-ink" : isFree ? "border-line bg-panel text-fg" : "border-line bg-bg text-faint",
                )}
                style={{
                  left: `${(tb.position_x / 1000) * 100}%`,
                  top: `${(tb.position_y / 800) * 100}%`,
                  width: `${(tb.width / 1000) * 100}%`,
                  height: `${(tb.height / 800) * 100}%`,
                }}
              >
                <span>{tb.name}</span>
                <span className="tabular-nums">{tb.capacity}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 flex gap-3 text-xs text-faint">
          <span>{t(n.lang, "free")}</span>
          <span>{t(n.lang, "held")}</span>
          <span className="text-champagne">{t(n.lang, "picked")}</span>
        </p>

        <div className="mt-5 grid gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">{t(n.lang, "date")}</span>
            <select
              className="h-11 w-full rounded-md border border-line bg-panel px-3 text-sm"
              value={ymd}
              onChange={(e) => setYmd(e.target.value)}
            >
              {days.map((d) => (
                <option key={d} value={d}>
                  {formatDay(d, n.lang)}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted">{t(n.lang, "start")}</span>
              <select className="h-11 w-full rounded-md border border-line bg-panel px-3 text-sm" value={hm} onChange={(e) => setHm(e.target.value)}>
                {START_SLOTS.map((slot) => {
                  const past = n.now ? atBkk(ymd, slot).getTime() <= n.now.getTime() : false;
                  return (
                    <option key={slot} value={slot} disabled={past}>
                      {slot}
                    </option>
                  );
                })}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted">{t(n.lang, "duration")}</span>
              <select
                className="h-11 w-full rounded-md border border-line bg-panel px-3 text-sm"
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
              >
                {[1, 2, 3].map((h) => (
                  <option key={h} value={h}>
                    {t(n.lang, "hours", { n: h })}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center justify-between rounded-md bg-panel px-3">
            <span className="text-sm">{t(n.lang, "guests")}</span>
            <div className="flex items-center">
              <button type="button" className="h-11 w-11 text-lg" onClick={() => setGuests((g) => Math.max(1, g - 1))}>
                −
              </button>
              <span className="w-8 text-center text-sm tabular-nums">{guests}</span>
              <button
                type="button"
                className="h-11 w-11 text-lg"
                onClick={() => setGuests((g) => Math.min(picked?.capacity ?? 8, g + 1))}
              >
                +
              </button>
            </div>
          </div>
          <Field label={t(n.lang, "name")} value={name} onChange={(e) => setName(e.target.value)} />
          <Field label={t(n.lang, "phone")} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <TextArea label={t(n.lang, "note")} placeholder={t(n.lang, "notePh")} value={note} onChange={(e) => setNote(e.target.value)} />
          {n.mode === "demo" && n.viewAs === "staff" ? <p className="text-xs text-muted">{t(n.lang, "staffBookHint")}</p> : null}
          {err ? (
            <p className="text-sm text-bad" role="alert">
              {err}
            </p>
          ) : null}
          <Button size="full" disabled={busy} onClick={() => void submit()}>
            {n.mode === "live" && !n.signedIn ? t(n.lang, "signInToBook") : t(n.lang, "send")}
          </Button>
        </div>

        <h3 className="mt-8 text-sm font-medium">{t(n.lang, "reviews")}</h3>
        <ul className="mt-3 grid gap-3">
          {n.reviewsFor(venue.id).map((r) => (
            <li key={`${r.author_name}-${r.body}`} className="rounded-lg bg-panel p-3">
              <p className="text-xs text-champagne tabular-nums">{r.rating}/5</p>
              <p className="mt-1 text-sm">{r.body}</p>
              <p className="mt-1 text-xs text-faint">{r.author_name || t(n.lang, "member")}</p>
            </li>
          ))}
        </ul>
        <div className="mt-3 grid gap-3">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((s) => (
              <button key={s} type="button" className="h-11 w-11" onClick={() => setStars(s)} aria-label={`${s}`}>
                <Star className={cn("mx-auto size-5", s <= stars ? "fill-champagne text-champagne" : "text-faint")} />
              </button>
            ))}
          </div>
          <TextArea label={t(n.lang, "rate")} placeholder={t(n.lang, "reviewPh")} value={review} onChange={(e) => setReview(e.target.value)} />
          <Button
            variant="quiet"
            onClick={() => {
              void n.saveReview(venue.id, stars, review);
              setReview("");
              n.flash(t(n.lang, "saved"));
            }}
          >
            {t(n.lang, "saveReview")}
          </Button>
        </div>
      </div>
    </div>
  );
}

function knownErr(lang: "th" | "en", code: string, message?: string): string {
  const key = `err.${code}` as CopyKey;
  const known: CopyKey[] = [
    "err.not_authenticated",
    "err.account_inactive",
    "err.invalid_interval",
    "err.invalid_contact",
    "err.table_not_found",
    "err.venue_not_available",
    "err.guest_count_exceeds_capacity",
    "err.venue_closed",
    "err.table_unavailable",
    "err.trial_expired",
    "err.booking_not_found",
    "err.not_cancellable",
    "err.cancellation_window_closed",
    "err.forbidden",
    "err.invalid_status_transition",
    "err.booking_expired",
    "err.rejection_reason_required",
    "err.invalid_message",
    "err.unknown",
  ];
  if (code === "confirm_email") {
    return lang === "th" ? "ต้องยืนยันอีเมลก่อนเข้าใช้งาน" : "Confirm the email before signing in";
  }
  if (known.includes(key)) return t(lang, key);
  return message || t(lang, "err.unknown");
}

function BookingsScreen() {
  const n = useNight();
  const [pane, setPane] = useState<"mine" | "queue">(n.viewAs === "staff" ? "queue" : "mine");
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const rows = pane === "queue" ? n.queue() : n.myBookings();

  async function act(kind: "confirm" | "reject" | "complete" | "cancel" | "cancelStaff", id: string) {
    setErr(null);
    const res =
      kind === "cancel"
        ? await n.cancelMine(id)
        : await n.setStatus(
            id,
            kind === "confirm" ? "confirmed" : kind === "reject" ? "rejected" : kind === "complete" ? "completed" : "cancelled",
            null,
            kind === "reject" ? reason : null,
          );
    if (!res.ok) {
      setErr(knownErr(n.lang, res.code, res.message));
      return;
    }
    setRejecting(null);
    setReason("");
    const banner =
      kind === "confirm"
        ? "banner_confirmed"
        : kind === "reject"
          ? "banner_rejected"
          : kind === "complete"
            ? "banner_completed"
            : "banner_cancelled";
    n.flash(t(n.lang, banner));
  }

  return (
    <div className="px-4 py-4">
      <div className="grid h-11 grid-cols-2 rounded-md bg-panel p-1">
        <button type="button" className={cn("rounded-sm text-sm", pane === "mine" ? "bg-champagne text-ink" : "text-muted")} onClick={() => setPane("mine")}>
          {t(n.lang, "mine")}
        </button>
        <button
          type="button"
          className={cn("rounded-sm text-sm", pane === "queue" ? "bg-violet text-fg" : "text-muted")}
          onClick={() => {
            setPane("queue");
            if (n.canStaff) n.setViewAs("staff");
          }}
        >
          {t(n.lang, "queue")}
        </button>
      </div>
      {err ? <p className="mt-3 text-sm text-bad">{err}</p> : null}
      <ul className="mt-4 grid gap-3">
        {rows.length === 0 ? <li className="text-sm text-muted">{pane === "queue" ? t(n.lang, "emptyQueue") : t(n.lang, "emptyMine")}</li> : null}
        {rows.map((b) => (
          <li key={b.id} className="glass-card rounded-lg p-4">
            <BookingBody booking={b} staff={pane === "queue"} />
            {pane === "mine" && (b.status === "pending" || b.status === "confirmed") ? (
              <Button className="mt-3" variant="line" onClick={() => void act("cancel", b.id)}>
                {t(n.lang, "cancel")}
              </Button>
            ) : null}
            {pane === "queue" && b.status === "pending" ? (
              <div className="mt-3 grid gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <Button onClick={() => void act("confirm", b.id)}>{t(n.lang, "confirm")}</Button>
                  <Button variant="line" onClick={() => setRejecting(rejecting === b.id ? null : b.id)}>
                    {t(n.lang, "reject")}
                  </Button>
                </div>
                {rejecting === b.id ? (
                  <>
                    <Field label={t(n.lang, "reason")} placeholder={t(n.lang, "reasonPh")} value={reason} onChange={(e) => setReason(e.target.value)} />
                    <Button variant="danger" onClick={() => void act("reject", b.id)}>
                      {t(n.lang, "reject")}
                    </Button>
                  </>
                ) : null}
                <Button variant="quiet" onClick={() => n.open({ name: "thread", venueId: b.venue_id, customerId: b.customer_id })}>
                  {t(n.lang, "chat")}
                </Button>
              </div>
            ) : null}
            {pane === "queue" && b.status === "confirmed" ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button onClick={() => void act("complete", b.id)}>{t(n.lang, "complete")}</Button>
                <Button variant="line" onClick={() => void act("cancelStaff", b.id)}>
                  {t(n.lang, "cancel")}
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function BookingBody({ booking, staff }: { booking: Booking; staff: boolean }) {
  const n = useNight();
  const venue = n.venueById(booking.venue_id);
  const table = n.tableById(booking.table_id);
  const statusKey = `status_${booking.status}` as CopyKey;
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{venue ? n.nameOf(venue) : booking.venue_id}</p>
          <p className="mt-1 text-xs text-faint tabular-nums">
            {t(n.lang, "ref")} {booking.booking_reference}
          </p>
        </div>
        <Status status={booking.status} label={t(n.lang, statusKey)} />
      </div>
      <p className="mt-3 text-sm tabular-nums">{formatWhen(booking.starts_at, n.lang)}</p>
      <p className="mt-1 text-xs text-muted">
        {t(n.lang, "table")} {table?.name ?? booking.table_id} · {t(n.lang, "people", { n: booking.guest_count })}
      </p>
      {booking.status === "pending" && booking.hold_expires_at ? (
        <p className="mt-2 text-xs text-warn tabular-nums">{t(n.lang, "hold", { t: formatClock(booking.hold_expires_at) })}</p>
      ) : null}
      {staff ? (
        <p className="mt-2 text-sm">
          {booking.customer_name} · <span className="tabular-nums">{booking.customer_phone}</span>
        </p>
      ) : null}
      {booking.customer_note ? <p className="mt-2 text-sm text-muted">{booking.customer_note}</p> : null}
      {booking.rejection_reason ? <p className="mt-2 text-sm text-bad">{booking.rejection_reason}</p> : null}
      {booking.venue_note ? <p className="mt-2 text-sm text-muted">{booking.venue_note}</p> : null}
    </div>
  );
}

function Status({ status, label }: { status: BookingStatus; label: string }) {
  const tone =
    status === "confirmed" ? "text-ok" : status === "pending" ? "text-warn" : status === "completed" ? "text-muted" : "text-bad";
  return <span className={cn("text-xs font-medium", tone)}>{label}</span>;
}

function InboxScreen() {
  const n = useNight();
  const threads = n.threads();
  return (
    <div className="px-4 py-4">
      <h2 className="text-lg font-medium">{t(n.lang, "inbox")}</h2>
      <ul className="mt-4 grid gap-2">
        {threads.length === 0 ? <li className="text-sm text-muted">{t(n.lang, "emptyChat")}</li> : null}
        {threads.map((th) => {
          const venue = n.venueById(th.venueId);
          return (
            <li key={`${th.venueId}:${th.customerId}`}>
              <button
                type="button"
                className="w-full rounded-lg bg-panel p-4 text-left"
                onClick={() => n.open({ name: "thread", venueId: th.venueId, customerId: th.customerId })}
              >
                <p className="text-sm font-medium">{venue ? n.nameOf(venue) : th.venueId}</p>
                <p className="mt-1 truncate text-sm text-muted">{th.last}</p>
                <p className="mt-2 text-xs text-faint tabular-nums">{formatWhen(th.at, n.lang)}</p>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ThreadScreen({ venueId, customerId }: { venueId: string; customerId: string }) {
  const n = useNight();
  const venue = n.venueById(venueId);
  const msgs = n.messagesFor(venueId, customerId);
  const [body, setBody] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function send() {
    const res = await n.sendChat(venueId, customerId, body);
    if (!res.ok) {
      setErr(knownErr(n.lang, res.code, res.message));
      return;
    }
    setBody("");
    setErr(null);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-line px-2 py-2">
        <Back />
        <p className="truncate text-sm font-medium">{venue ? n.nameOf(venue) : t(n.lang, "thread")}</p>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {msgs.length === 0 ? <p className="text-sm text-muted">{t(n.lang, "emptyChat")}</p> : null}
        {msgs.map((m) => {
          const mine = n.viewAs === "staff" ? m.sender_role === "venue" : m.sender_role === "customer";
          return (
            <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[80%] rounded-lg px-3 py-2 text-sm", mine ? "bg-champagne text-ink" : "bg-panel text-fg")}>
                <p>{m.body}</p>
                <p className={cn("mt-1 text-xs tabular-nums", mine ? "text-ink" : "text-faint")}>{formatClock(m.created_at)}</p>
              </div>
            </div>
          );
        })}
      </div>
      {err ? <p className="px-4 text-sm text-bad">{err}</p> : null}
      <form
        className="flex gap-2 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t(n.lang, "msgPh")}
          className="h-11 min-w-0 flex-1 rounded-md border border-line bg-panel px-3 text-sm outline-none focus:border-champagne"
        />
        <Button type="submit" aria-label={t(n.lang, "sendMsg")}>
          <Send className="size-4" />
        </Button>
      </form>
    </div>
  );
}

function AlertsScreen() {
  const n = useNight();
  useEffect(() => {
    void n.markAlertsRead();
  }, []);
  const rows = n.notices();
  return (
    <div className="px-4 py-4">
      <h2 className="text-lg font-medium">{t(n.lang, "alerts")}</h2>
      <ul className="mt-4 grid gap-2">
        {rows.length === 0 ? <li className="text-sm text-muted">{t(n.lang, "emptyAlerts")}</li> : null}
        {rows.map((note) => (
          <li key={note.id} className="rounded-lg bg-panel p-4">
            <p className="text-sm font-medium">{translateKey(n.lang, note.title)}</p>
            <p className="mt-1 text-sm text-muted">{translateKey(n.lang, note.body)}</p>
            <p className="mt-2 text-xs text-faint tabular-nums">{formatWhen(note.created_at, n.lang)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProfileScreen() {
  const n = useNight();
  const [form, setForm] = useState(n.contact);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm(n.contact);
  }, [n.contact.full_name, n.contact.phone, n.mode, n.viewAs]);

  return (
    <div className="grid gap-6 px-4 py-4">
      <div>
        <h2 className="text-lg font-medium">{t(n.lang, "profile")}</h2>
        <p className="mt-1 text-xs text-faint">{n.signedIn ? n.email : n.mode === "live" ? t(n.lang, "guestLive") : t(n.lang, "demo")}</p>
        {n.signedIn && n.liveRole ? <p className="mt-1 text-xs text-muted">{n.liveRole}</p> : null}
      </div>
      <div className="grid gap-3">
        <h3 className="text-sm font-medium text-muted">{t(n.lang, "contact")}</h3>
        <Field label={t(n.lang, "name")} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        <Field label={t(n.lang, "phone")} inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <Button
          onClick={() => {
            void n.saveContact(form).then((res) => setMsg(res.ok ? t(n.lang, "saved") : knownErr(n.lang, res.code, res.message)));
            if (n.mode === "demo" && n.viewAs !== "staff") n.setCustomer(form);
          }}
        >
          {t(n.lang, "save")}
        </Button>
      </div>
      <div className="grid gap-3">
        <h3 className="text-sm font-medium text-muted">{t(n.lang, "connect")}</h3>
        <p className="text-sm leading-relaxed text-muted">{t(n.lang, "connectBody")}</p>
        {n.signedIn ? (
          <Button variant="line" onClick={() => void n.disconnect()}>
            {t(n.lang, "signOut")}
          </Button>
        ) : (
          <>
            <Field label={t(n.lang, "email")} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Field label={t(n.lang, "password")} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <Button
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void n.connect(email, password).then((res) => {
                    setBusy(false);
                    setMsg(res.ok ? t(n.lang, "live") : knownErr(n.lang, res.code, res.message));
                  });
                }}
              >
                {t(n.lang, "signIn")}
              </Button>
              <Button
                variant="line"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void n.register(email, password).then((res) => {
                    setBusy(false);
                    setMsg(res.ok ? t(n.lang, "live") : knownErr(n.lang, res.code, res.message));
                  });
                }}
              >
                {t(n.lang, "signUp")}
              </Button>
            </div>
          </>
        )}
      </div>
      {n.mode === "demo" ? (
        <Button
          variant="quiet"
          onClick={() => {
            n.resetDemo();
            setMsg(t(n.lang, "resetDone"));
          }}
        >
          {t(n.lang, "reset")}
        </Button>
      ) : null}
      {msg ? <p className="text-sm text-muted">{msg}</p> : null}
      <p className="text-xs leading-relaxed text-faint">{t(n.lang, "switchHint")}</p>
    </div>
  );
}

function ChatHandoff({
  venue,
  startsAt,
  tableName,
  guests,
  customerName,
}: {
  venue: Venue;
  startsAt: Date;
  tableName?: string;
  guests: number;
  customerName: string;
}) {
  const n = useNight();
  const text = bookingChatSummary({
    venue,
    lang: n.lang,
    startsAt,
    tableName,
    guests,
    customerName,
  });
  return (
    <div className="mt-3 grid gap-2">
      <p className="text-xs text-faint">{t(n.lang, "chatHandoffHint")}</p>
      <div className="grid grid-cols-2 gap-2">
        <a
          className="flex h-11 items-center justify-center rounded-md bg-panel text-sm"
          href={lineChatUrl(venue, text)}
          target="_blank"
          rel="noreferrer"
        >
          {t(n.lang, "sendLine")}
        </a>
        <a
          className="flex h-11 items-center justify-center rounded-md bg-panel text-sm"
          href={messengerChatUrl(venue, text)}
          target="_blank"
          rel="noreferrer"
        >
          {t(n.lang, "sendFacebook")}
        </a>
      </div>
    </div>
  );
}

function Back({ overlay = false }: { overlay?: boolean }) {
  const n = useNight();
  return (
    <button
      type="button"
      onClick={() => n.back()}
      className={cn("flex h-11 items-center gap-1 rounded-md px-2 text-sm", overlay ? "bg-panel text-fg" : "text-fg")}
    >
      <ChevronLeft className="size-4" />
      {t(n.lang, "back")}
    </button>
  );
}
