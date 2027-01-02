import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Beer,
  Bell,
  ChevronLeft,
  Clock,
  Heart,
  MapPin,
  Martini,
  MessageSquare,
  Music,
  Navigation,
  Search,
  Send,
  Share2,
  Sparkles,
  Star,
  UserRound,
  Utensils,
  Wine,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button, Field, TextArea } from "@/components/ui/button";
import { FloorPlan } from "@/components/kkn/floor-plan";
import { useNight, type View } from "@/components/kkn/provider";
import type { CopyKey } from "@/lib/kkn/i18n";
import { t, translateKey } from "@/lib/kkn/i18n";
import { addDaysYmd, atBkk, bkkYmd, defaultNight, formatClock, formatDay, formatWhen, hoursLabel, hoursMissing, START_SLOTS } from "@/lib/kkn/time";
import { venueIsOpen } from "@/lib/kkn/engine";
import { bookingChatSummary, lineChatUrl, messengerChatUrl } from "@/lib/kkn/chat";
import { venueShareUrl } from "@/lib/kkn/paths";
import { inviteText, lineShareUrl, shareNight } from "@/lib/kkn/share";
import { crowdKey, dressOf, factsOf, formatKm, haversineKm, venueMatchesMood, venueSearchHay, vibeOf } from "@/lib/kkn/venue-facts";
import type { Booking, BookingStatus, Venue } from "@/lib/kkn/types";
import { cn } from "@/lib/cn";
import { isNativeApp } from "@/lib/kkn/native";

const CATS = ["all", "pub", "bar", "nightclub", "lounge", "live_music", "restaurant", "entertainment"] as const;

function tabOf(view: View): View["name"] {
  if (view.name === "venue") return "discover";
  if (view.name === "thread") return "inbox";
  return view.name;
}

function tileClass(cat: string): string {
  if (cat === "all") return "tile-all";
  return `tile-${cat}`;
}

function CatIcon({ cat }: { cat: string }) {
  const cls = "size-4";
  const stroke = 2;
  if (cat === "pub") return <Beer className={cls} strokeWidth={stroke} />;
  if (cat === "bar") return <Martini className={cls} strokeWidth={stroke} />;
  if (cat === "nightclub") return <Sparkles className={cls} strokeWidth={stroke} />;
  if (cat === "lounge") return <Wine className={cls} strokeWidth={stroke} />;
  if (cat === "live_music") return <Music className={cls} strokeWidth={stroke} />;
  if (cat === "restaurant") return <Utensils className={cls} strokeWidth={stroke} />;
  return <Sparkles className={cls} strokeWidth={stroke} />;
}

function LangSwitch() {
  const n = useNight();
  return (
    <div className="glass-btn flex h-11 overflow-hidden rounded-full p-0.5">
      <button
        className={cn("rounded-full px-3 text-xs font-medium", n.lang === "th" ? "glass-lens text-white" : "text-white/70")}
        onClick={() => n.setLang("th")}
        type="button"
      >
        TH
      </button>
      <button
        className={cn("rounded-full px-3 text-xs font-medium", n.lang === "en" ? "glass-lens text-white" : "text-white/70")}
        onClick={() => n.setLang("en")}
        type="button"
      >
        EN
      </button>
    </div>
  );
}

export function NightApp() {
  return <Frame />;
}

function Frame() {
  const n = useNight();
  return (
    <div className="bg-bg text-fg lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1fr)_440px_minmax(0,1fr)]">
      <aside className="hidden h-dvh flex-col justify-between px-12 py-14 lg:flex">
        <div>
          <p className="text-xs font-medium tracking-[0.28em] text-cyan">KHON KAEN NIGHT</p>
          <h1 className="font-display mt-4 max-w-md text-5xl leading-tight tracking-tight">{t(n.lang, "asideTitle")}</h1>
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
  const onVenue = n.view.name === "venue";
  const mainRef = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  const showSwitch = !onVenue && n.view.name !== "thread" && !compact;

  useEffect(() => {
    setCompact(false);
    mainRef.current?.scrollTo({ top: 0 });
  }, [n.view.name, n.view.name === "venue" ? n.view.id : ""]);

  return (
    <div className="relative mx-auto flex h-dvh w-full max-w-[440px] flex-col overflow-hidden bg-transparent lg:border-x lg:border-white/10">
      <header
        className={cn(
          "glass z-20 shrink-0 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]",
          compact ? "pb-2" : "pb-3",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className={cn("font-display truncate", compact ? "text-lg" : "text-xl")}>{t(n.lang, "appName")}</p>
            {compact ? null : (
              <p className="truncate text-xs text-faint">
                {n.mode === "live" ? (n.signedIn ? t(n.lang, "liveFoot") : t(n.lang, "liveGuestFoot")) : t(n.lang, "demoFoot")}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="glass-btn relative flex h-11 w-11 items-center justify-center rounded-full text-white"
              onClick={() => n.tab("alerts")}
              aria-label={t(n.lang, "navAlerts")}
            >
              <Bell className="size-5" strokeWidth={2} />
              {n.unread ? <span className="absolute top-2 right-2 size-2 rounded-full bg-[#ff3b30]" /> : null}
            </button>
            <LangSwitch />
          </div>
        </div>
        {showSwitch ? (
          <div className="mt-3 grid h-11 grid-cols-2 gap-2">
            <Link to="/login" className="glass-btn flex items-center justify-center rounded-full text-sm text-white">
              {t(n.lang, "customerLoginCta")}
            </Link>
            {n.canStaff ? (
              <Link to="/venue" className="glow-cta flex items-center justify-center rounded-full text-sm font-medium">
                {t(n.lang, "venueDashboard")}
              </Link>
            ) : (
              <Link to="/venue/login" className="glass-btn flex items-center justify-center rounded-full text-sm text-white">
                {t(n.lang, "venueLoginCta")}
              </Link>
            )}
          </div>
        ) : null}
        {n.banner ? (
          <p className="mt-3 rounded-2xl bg-white/8 px-3 py-2 text-sm text-fg" role="status">
            {n.banner}
          </p>
        ) : null}
      </header>
      <main
        ref={mainRef}
        className={cn(
          "min-h-0 flex-1",
          locked ? "flex flex-col overflow-hidden" : "overflow-y-auto overflow-x-hidden",
        )}
        onScroll={(event) => {
          if (locked) return;
          setCompact(event.currentTarget.scrollTop > 20);
        }}
      >
        <InstallPrompt />
        <Screen />
      </main>
      <nav className="glass-bar absolute inset-x-3 bottom-[max(0.55rem,env(safe-area-inset-bottom))] z-30 grid grid-cols-5 rounded-full px-1.5 py-1">
        <NavButton id="discover" label={t(n.lang, "navTonight")} icon={<Sparkles className="size-[22px]" strokeWidth={2} />} />
        <NavButton id="bookings" label={t(n.lang, "navBooks")} icon={<Clock className="size-[22px]" strokeWidth={2} />} />
        <NavButton id="inbox" label={t(n.lang, "navChat")} icon={<MessageSquare className="size-[22px]" strokeWidth={2} />} badge={n.unreadThreads} />
        <NavButton id="alerts" label={t(n.lang, "navAlerts")} icon={<Bell className="size-[22px]" strokeWidth={2} />} badge={n.unread} />
        <NavButton id="profile" label={t(n.lang, "navMe")} icon={<UserRound className="size-[22px]" strokeWidth={2} />} />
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
    <button
      type="button"
      className={cn("relative flex h-[3.35rem] flex-col items-center justify-center gap-0.5", on ? "text-white" : "text-white/70")}
      onClick={() => n.tab(id)}
    >
      <span className={cn("relative flex h-8 w-[3.15rem] items-center justify-center rounded-full", on ? "glass-lens" : null)}>
        {icon}
        {badge ? <span className="absolute top-0.5 right-1.5 size-2 rounded-full bg-[#ff3b30]" /> : null}
      </span>
      <span className="text-[10px] leading-none">{label}</span>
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

function InstallPrompt() {
  const n = useNight();
  const [deferred, setDeferred] = useState<{ prompt: () => Promise<void> } | null>(null);
  const [hidden, setHidden] = useState(true);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem("kkn-install-hide") === "1") return;
    } catch {
      /* ignore */
    }
    const standalone = window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    if (standalone || isNativeApp()) return;
    const isiOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIos(isiOS);
    setHidden(false);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      const promptEvent = event as Event & { prompt: () => Promise<void> };
      setDeferred(promptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (hidden) return null;
  return (
    <div className="glass-card mx-4 mt-3 rounded-2xl p-3">
      <p className="text-sm font-medium">{t(n.lang, "installTitle")}</p>
      <p className="mt-1 text-xs text-muted">{ios && !deferred ? t(n.lang, "installIos") : t(n.lang, "installBody")}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {deferred ? (
          <Button
            onClick={() => {
              void deferred.prompt();
              setHidden(true);
            }}
          >
            {t(n.lang, "installCta")}
          </Button>
        ) : (
          <span />
        )}
        <Button
          variant="line"
          onClick={() => {
            setHidden(true);
            try {
              localStorage.setItem("kkn-install-hide", "1");
            } catch {
              /* ignore */
            }
          }}
        >
          {t(n.lang, "installLater")}
        </Button>
      </div>
    </div>
  );
}

function DiscoverScreen() {
  const n = useNight();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [savedOnly, setSavedOnly] = useState(false);
  const [mood, setMood] = useState("");
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [geoErr, setGeoErr] = useState(false);

  const scoped = useMemo(
    () =>
      n.venues.filter((v) => {
        if (cat !== "all" && v.category !== cat) return false;
        if (savedOnly && !n.isFav(v.id)) return false;
        return true;
      }),
    [n, cat, savedOnly],
  );

  const moodCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const chip of ["แจ๊ส", "jazz", "สด", "live", "ชิล", "วิว"]) {
      counts[chip] = scoped.filter((v) => venueMatchesMood(v, chip)).length;
    }
    return counts;
  }, [scoped]);

  const list = useMemo(() => {
    const rows = scoped.filter((v) => {
      const hay = venueSearchHay(v);
      if (q.trim() && !hay.includes(q.trim().toLowerCase()) && !venueMatchesMood(v, q.trim())) return false;
      if (mood && !venueMatchesMood(v, mood)) return false;
      return true;
    });
    if (!here) return rows;
    return [...rows].sort(
      (a, b) => haversineKm(here.lat, here.lng, a.latitude, a.longitude) - haversineKm(here.lat, here.lng, b.latitude, b.longitude),
    );
  }, [scoped, q, here, mood]);

  const sponsored = [...n.venues]
    .filter((v) => v.is_sponsored)
    .sort((a, b) => (a.sponsored_rank ?? 99) - (b.sponsored_rank ?? 99));
  const openNow = n.now
    ? n.venues.filter((v) => venueIsOpen(v.opening_hours, n.now as Date, new Date((n.now as Date).getTime() + 60_000)))
    : [];

  function locate() {
    if (!navigator.geolocation) {
      setGeoErr(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoErr(false);
      },
      () => setGeoErr(true),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  }

  return (
    <div className="px-4 py-4 pb-[calc(5.4rem+env(safe-area-inset-bottom))]">
      <p className="text-xs tracking-[0.22em] text-cyan uppercase">{t(n.lang, "tonight")}</p>
      <h2 className="font-display mt-1 text-3xl leading-tight">{t(n.lang, "tonightTitle")}</h2>
      <p className="mt-2 text-sm text-muted">{t(n.lang, "tonightBody")}</p>

      {sponsored.length > 0 ? (
        <section className="mt-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium">{t(n.lang, "sponsoredTitle")}</h3>
            <span className="rounded-full bg-white/8 px-2 py-1 text-[11px] tracking-wide text-champagne uppercase">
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
                className="relative h-44 w-36 shrink-0 overflow-hidden rounded-[1.4rem] text-left"
              >
                <img src={v.cover} alt="" className="h-full w-full object-cover" />
                <div className="light-wash absolute inset-0" />
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <p className="truncate text-sm font-medium">{n.nameOf(v)}</p>
                  <p className="mt-1 text-[11px] text-champagne">{t(n.lang, "sponsoredBadge")}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-5">
        <h3 className="text-sm font-medium text-muted">{t(n.lang, "tonight")}</h3>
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
                  className="glass-card w-48 shrink-0 overflow-hidden rounded-2xl text-left"
                >
                  <img src={venue.cover} alt="" className="h-20 w-full object-cover" />
                  <div className="p-3">
                    <p className="truncate text-sm font-medium">{title}</p>
                    <p className="mt-1 truncate text-xs text-muted">{n.nameOf(venue)}</p>
                    <p className="mt-2 text-xs text-champagne tabular-nums">{formatWhen(ev.start_at, n.lang)}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {openNow.length > 0 ? (
        <section className="mt-5">
          <h3 className="text-sm font-medium text-muted">{t(n.lang, "openNow")}</h3>
          <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
            {openNow.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => n.open({ name: "venue", id: v.id })}
                className="glass-card flex w-40 shrink-0 items-center gap-2 rounded-2xl p-2 text-left"
              >
                <img src={v.cover} alt="" className="size-12 rounded-xl object-cover" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{n.nameOf(v)}</p>
                  <p className="text-[11px] text-ok">{t(n.lang, "open")}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <label className="relative mt-5 block">
        <Search className="pointer-events-none absolute top-3 left-3 size-5 text-faint" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t(n.lang, "search")}
          className="h-12 w-full rounded-full border border-white/12 bg-white/6 pr-3 pl-10 text-sm outline-none placeholder:text-faint focus:border-neon"
        />
      </label>

      <div className="mt-3 grid grid-cols-4 gap-2">
        {CATS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={cn(
              "flex min-h-[4.6rem] flex-col items-start justify-between rounded-2xl p-2 text-left text-ink",
              tileClass(c),
              cat === c ? "ring-2 ring-white" : "opacity-90",
            )}
          >
            <CatIcon cat={c} />
            <span className="text-[11px] font-semibold leading-tight">{c === "all" ? t(n.lang, "all") : t(n.lang, `cat_${c}` as CopyKey)}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={locate}
          className={cn("flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm", here ? "glow-cta" : "glass-card")}
        >
          <Navigation className="size-4" strokeWidth={2} />
          {here ? t(n.lang, "nearMe") : t(n.lang, "nearMeOff")}
        </button>
        <button
          type="button"
          onClick={() => setSavedOnly((v) => !v)}
          className={cn("flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm", savedOnly ? "glow-cta" : "glass-card")}
        >
          <Heart className="size-4" strokeWidth={2} />
          {t(n.lang, "savedOnly")}
        </button>
      </div>
      {geoErr ? <p className="mt-2 text-xs text-warn">{t(n.lang, "noGeo")}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {["", "แจ๊ส", "jazz", "สด", "live", "ชิล", "วิว"].map((chip) => {
          const empty = Boolean(chip) && (moodCounts[chip] ?? 0) === 0;
          return (
            <button
              key={chip || "all"}
              type="button"
              disabled={empty}
              onClick={() => setMood(chip)}
              className={cn(
                "h-9 rounded-full px-3 text-xs",
                mood === chip ? "glow-cta" : "glass-card",
                empty ? "cursor-not-allowed opacity-40" : null,
              )}
            >
              {chip ? chip : t(n.lang, "moodAll")}
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid gap-4">
        {list.length === 0 ? <p className="text-sm text-muted">{t(n.lang, "emptyVenues")}</p> : null}
        {list.map((v) => (
          <VenueCard key={v.id} venue={v} here={here} />
        ))}
      </div>
    </div>
  );
}

function VenueCard({ venue, here }: { venue: Venue; here: { lat: number; lng: number } | null }) {
  const n = useNight();
  const open = n.now ? venueIsOpen(venue.opening_hours, n.now, new Date(n.now.getTime() + 60_000)) : null;
  const rating = n.ratingOf(venue.id);
  const fav = n.isFav(venue.id);
  const km = here ? haversineKm(here.lat, here.lng, venue.latitude, venue.longitude) : null;
  return (
    <article className="glass-card overflow-hidden rounded-[1.5rem]">
      <button type="button" onClick={() => n.open({ name: "venue", id: venue.id })} className="block w-full text-left">
        <div className="relative">
          <img src={venue.cover} alt={n.nameOf(venue)} className="h-48 w-full object-cover" />
          <div className="light-wash absolute inset-0" />
          <div className="absolute top-3 left-3 flex gap-2">
            {venue.is_sponsored ? (
              <span className="rounded-full bg-black/45 px-2 py-1 text-[11px] text-champagne">{t(n.lang, "sponsoredBadge")}</span>
            ) : null}
            {hoursMissing(venue.opening_hours) ? (
              <span className="rounded-full bg-warn/20 px-2 py-1 text-[11px] text-warn">{t(n.lang, "hoursMissing")}</span>
            ) : open === null ? null : (
              <span className={cn("rounded-full px-2 py-1 text-[11px]", open ? "bg-ok/20 text-ok" : "bg-bad/20 text-bad")}>
                {open ? t(n.lang, "open") : t(n.lang, "closed")}
              </span>
            )}
          </div>
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display truncate text-2xl">{n.nameOf(venue)}</h3>
              <p className="truncate text-sm text-muted">{n.lang === "th" ? venue.name_en : venue.name_th}</p>
            </div>
            <span className="shrink-0 text-sm text-champagne tabular-nums">{"฿".repeat(venue.price_level)}</span>
          </div>
          <p className="mt-2 flex items-center gap-2 text-xs text-faint">
            <MapPin className="size-3.5 text-cyan" strokeWidth={2} />
            <span className="truncate">{venue.district}</span>
            <span>·</span>
            <span>{t(n.lang, `cat_${venue.category}` as CopyKey)}</span>
            {km !== null ? <span className="text-cyan">{formatKm(km, n.lang)}</span> : null}
          </p>
          <p className="mt-2 text-xs text-muted">{vibeOf(venue, n.lang)}</p>
          {rating !== null ? (
            <p className="mt-2 flex items-center gap-1 text-xs text-muted tabular-nums">
              <Star className="size-3.5 fill-champagne text-champagne" strokeWidth={2} />
              {rating.toFixed(1)}
            </p>
          ) : null}
        </div>
      </button>
      <div className="flex justify-end px-3 pb-3">
        <button
          type="button"
          className="glass-btn flex h-11 items-center gap-1 rounded-full px-3 text-sm text-white"
          onClick={() => void n.toggleFav(venue.id)}
        >
          <Heart className={cn("size-4", fav ? "fill-neon text-neon" : "text-white")} strokeWidth={2} />
          {fav ? t(n.lang, "unfavorite") : t(n.lang, "favorite")}
        </button>
      </div>
    </article>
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
  useEffect(() => {
    setName(n.mode === "live" ? n.contact.full_name : n.customer.full_name);
    setPhone(n.mode === "live" ? n.contact.phone : n.customer.phone);
  }, [n.contact.full_name, n.contact.phone, n.customer.full_name, n.customer.phone, n.mode]);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState("");
  const [stars, setStars] = useState(5);
  const [story, setStory] = useState(false);

  const tables = n.tables.filter((tb) => tb.venue_id === (venue?.id ?? id));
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
  useEffect(() => {
    if (tableId && free.has(tableId)) return;
    const first = tables.find((tb) => free.has(tb.id));
    if (first) setTableId(first.id);
  }, [free, tables, tableId]);
  const picked = tables.find((tb) => tb.id === tableId) ?? null;
  useEffect(() => {
    document.querySelector("main")?.scrollTo({ top: 0 });
  }, [id]);

  if (!venue) {
    return (
      <div className="p-4">
        <Back />
        <p className="text-sm text-muted">{n.catalogReady ? t(n.lang, "venueMissing") : t(n.lang, "venueLoading")}</p>
      </div>
    );
  }

  const days = n.now ? Array.from({ length: 7 }, (_, i) => addDaysYmd(bkkYmd(n.now as Date), i)) : [ymd];
  const fav = n.isFav(venue.id);
  const watching = n.isWatching(venue.id);
  const facts = factsOf(venue);
  const crowd = crowdKey(free.size, tables.filter((tb) => tb.is_active).length);
  const parking = venue.facilities.includes("parking");

  async function submit() {
    if (!venue) return;
    if (n.mode === "live" && !n.signedIn) {
      setErr(t(n.lang, "err.not_authenticated"));
      n.tab("profile");
      n.flash(t(n.lang, "signInToBook"));
      return;
    }
    if (hoursMissing(venue.opening_hours)) {
      setErr(t(n.lang, "err.hours_missing"));
      return;
    }
    if (!name.trim() || !phone.trim()) {
      setErr(t(n.lang, "needContact"));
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
    <div className="pb-[calc(12.5rem+env(safe-area-inset-bottom))]">
      <div className="relative">
        <button type="button" className="block w-full" onClick={() => setStory(true)} aria-label={t(n.lang, "story")}>
          <img src={venue.cover} alt="" className="h-64 w-full object-cover" />
          <div className="light-wash absolute inset-0" />
        </button>
        <div className="absolute top-3 left-3">
          <Back overlay />
        </div>
        <p className="absolute right-3 bottom-3 rounded-full bg-black/45 px-3 py-1 text-xs">{t(n.lang, "story")}</p>
      </div>
      {story ? (
        <div className="fixed inset-0 z-40 flex items-end bg-black/70 p-3" role="dialog" aria-modal="true">
          <div className="glass relative mx-auto w-full max-w-[440px] overflow-hidden rounded-[1.6rem]">
            <img src={venue.cover} alt="" className="h-[70dvh] w-full object-cover" />
            <div className="light-wash absolute inset-0" />
            <div className="absolute inset-x-0 bottom-0 p-4">
              <p className="font-display text-3xl">{n.nameOf(venue)}</p>
              <p className="mt-2 text-sm text-muted">{vibeOf(venue, n.lang)}</p>
              <Button className="mt-4" size="full" onClick={() => setStory(false)}>
                {t(n.lang, "bookThis")}
              </Button>
              <Button className="mt-2" size="full" variant="line" onClick={() => setStory(false)}>
                {t(n.lang, "close")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      <div className="px-4 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl tracking-tight">{n.nameOf(venue)}</h2>
            <p className="text-sm text-muted">{n.lang === "th" ? venue.name_en : venue.name_th}</p>
          </div>
          <button type="button" className="glass-btn flex h-11 items-center gap-1 rounded-full px-3 text-sm text-white" onClick={() => void n.toggleFav(venue.id)}>
            <Heart className={cn("size-4", fav ? "fill-neon text-neon" : "text-white")} strokeWidth={2} />
            {fav ? t(n.lang, "unfavorite") : t(n.lang, "favorite")}
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted">{n.blurbOf(venue)}</p>
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-faint">
          <span>{venue.district}</span>
          <span className="tabular-nums">{hoursMissing(venue.opening_hours) ? t(n.lang, "hoursMissing") : hoursLabel(venue.opening_hours, ymd)}</span>
          <span className="text-champagne">{"฿".repeat(venue.price_level)}</span>
          {venue.plan === "trial" ? <span className="text-warn">{t(n.lang, "trial")}</span> : null}
          {venue.plan === "expired" ? <span className="text-bad">{t(n.lang, "trialOff")}</span> : null}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <FactChip label={t(n.lang, "minSpend")} value={facts.min_spend_thb ? `฿${facts.min_spend_thb}` : "—"} />
          <FactChip label={t(n.lang, "dressCode")} value={dressOf(venue, n.lang)} />
          <FactChip label={t(n.lang, "parking")} value={parking ? t(n.lang, "parkingYes") : t(n.lang, "parkingNo")} />
          <FactChip label={t(n.lang, "vibe")} value={t(n.lang, crowd)} />
        </div>
        <p className="mt-2 text-xs text-cyan">{t(n.lang, "freeTables", { n: free.size })}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {venue.facilities.map((f) => (
            <span key={f} className="rounded-full bg-white/8 px-2 py-1 text-xs text-muted">
              {t(n.lang, `fac_${f}` as CopyKey)}
            </span>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            className="glass-btn h-11 rounded-full text-sm text-white"
            onClick={() => void n.toggleWatch(venue.id)}
          >
            {watching ? t(n.lang, "watchOff") : t(n.lang, "watchOn")}
          </button>
          <button
            type="button"
            className="glass-btn flex h-11 items-center justify-center gap-1 rounded-full text-sm text-white"
            onClick={() => {
              const text = inviteText({
                venueName: n.nameOf(venue),
                when: formatWhen(start.toISOString(), "th"),
                tableName: picked?.name,
                guests,
              });
              void shareNight(n.nameOf(venue), text).then((how) => {
                if (how === "copied") n.flash(t(n.lang, "shareCopied"));
              });
            }}
          >
            <Share2 className="size-4 text-white" strokeWidth={2} />
            {t(n.lang, "shareFriends")}
          </button>
        </div>
        <p className="mt-2 text-xs text-faint">{t(n.lang, "watchHint")}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <a
            className="glass-btn flex h-11 items-center justify-center rounded-full text-sm text-white"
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
              n.open({ name: "thread", venueId: venue.id, customerId: n.selfId });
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
        <p className="mt-1 text-xs text-faint">{t(n.lang, "pickFirstFree")}</p>
        <FloorPlan
          tables={tables}
          free={free}
          selectedId={tableId}
          onPick={(tb) => {
            setTableId(tb.id);
            if (guests > tb.capacity) setGuests(tb.capacity);
          }}
        />
        <p className="mt-2 flex flex-wrap gap-3 text-xs text-faint">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-ok/80" />
            {t(n.lang, "free")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-white/25" />
            {t(n.lang, "held")}
          </span>
          <span className="inline-flex items-center gap-1.5 text-champagne">
            <span className="size-2.5 rounded-full bg-[linear-gradient(135deg,#ff4ecd,#5ce1ff)]" />
            {t(n.lang, "picked")}
          </span>
        </p>

        <div className="mt-5 grid gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">{t(n.lang, "date")}</span>
            <select
              className="h-11 w-full rounded-2xl border border-white/12 bg-white/5 px-3 text-sm"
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
              <select className="h-11 w-full rounded-2xl border border-white/12 bg-white/5 px-3 text-sm" value={hm} onChange={(e) => setHm(e.target.value)}>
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
                className="h-11 w-full rounded-2xl border border-white/12 bg-white/5 px-3 text-sm"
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
          <div className="flex items-center justify-between rounded-2xl bg-white/6 px-3">
            <span className="text-sm">{t(n.lang, "guests")}</span>
            <div className="flex items-center">
              <button type="button" className="glass-btn h-11 w-11 rounded-full text-lg text-white" onClick={() => setGuests((g) => Math.max(1, g - 1))}>
                −
              </button>
              <span className="w-8 text-center text-sm tabular-nums">{guests}</span>
              <button
                type="button"
                className="glass-btn h-11 w-11 rounded-full text-lg text-white"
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
        </div>

        <h3 className="mt-8 text-sm font-medium">{t(n.lang, "reviews")}</h3>
        <ul className="mt-3 grid gap-3">
          {n.reviewsFor(venue.id).map((r) => (
            <li key={`${r.author_name}-${r.body}`} className="glass-card rounded-2xl p-3">
              <p className="text-xs text-champagne tabular-nums">{r.rating}/5</p>
              <p className="mt-1 text-sm">{r.body}</p>
              <p className="mt-1 text-xs text-faint">{r.author_name || t(n.lang, "member")}</p>
            </li>
          ))}
        </ul>
        {n.canReview(venue.id) ? (
          <div className="mt-3 grid gap-3">
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} type="button" className="glass-btn h-11 w-11 rounded-full" onClick={() => setStars(s)} aria-label={`${s}`}>
                  <Star className={cn("mx-auto size-5", s <= stars ? "fill-champagne text-champagne" : "text-white/70")} strokeWidth={2} />
                </button>
              ))}
            </div>
            <TextArea label={t(n.lang, "rate")} placeholder={t(n.lang, "reviewPh")} value={review} onChange={(e) => setReview(e.target.value)} />
            <Button
              variant="quiet"
              onClick={() => {
                void n.saveReview(venue.id, stars, review).then((res) => {
                  if (!res.ok) {
                    setErr(knownErr(n.lang, res.code, res.message));
                    return;
                  }
                  setReview("");
                  n.flash(t(n.lang, "saved"));
                });
              }}
            >
              {t(n.lang, "saveReview")}
            </Button>
          </div>
        ) : (
          <p className="mt-3 text-xs text-faint">{t(n.lang, "reviewNeedVisit")}</p>
        )}
        {hoursMissing(venue.opening_hours) ? <p className="mt-3 text-sm text-warn">{t(n.lang, "hoursMissingHint")}</p> : null}
      </div>
      <div className="glass-cta sticky bottom-[calc(4.85rem+env(safe-area-inset-bottom))] z-20 px-4 py-3">
        <Button size="full" disabled={busy || hoursMissing(venue.opening_hours)} onClick={() => void submit()}>
          {hoursMissing(venue.opening_hours)
            ? t(n.lang, "notBookable")
            : n.mode === "live" && !n.signedIn
              ? t(n.lang, "signInToBook")
              : picked
                ? `${t(n.lang, "bookThis")} · ${picked.name}`
                : t(n.lang, "needTable")}
        </Button>
      </div>
    </div>
  );
}

function FactChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass-card rounded-2xl p-3">
      <p className="text-[11px] text-faint">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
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
    "err.hours_missing",
    "err.hours_parse",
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
    "err.venue_pending",
    "err.review_after_visit",
    "err.unknown",
  ];
  if (code === "confirm_email") {
    return lang === "th" ? "ต้องยืนยันอีเมลก่อนเข้าใช้งาน" : "Confirm the email before signing in";
  }
  if (code !== "unknown" && known.includes(key)) return t(lang, key);
  if (message && message !== "unknown") return message;
  return t(lang, "err.unknown");
}

function remainLabel(iso: string, now: Date): string {
  const ms = Date.parse(iso) - now.getTime();
  if (ms <= 0) return "00:00";
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function BookingsScreen() {
  const n = useNight();
  const [err, setErr] = useState<string | null>(null);
  const [tick, setTick] = useState(() => new Date());
  const rows = n.myBookings();

  useEffect(() => {
    const id = window.setInterval(() => setTick(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  async function act(id: string) {
    setErr(null);
    const res = await n.cancelMine(id);
    if (!res.ok) {
      setErr(knownErr(n.lang, res.code, res.message));
      return;
    }
    n.flash(t(n.lang, "banner_cancelled"));
  }

  return (
    <div className="px-4 py-4 pb-[calc(5.4rem+env(safe-area-inset-bottom))]">
      <h2 className="font-display text-3xl">{t(n.lang, "navBooks")}</h2>
      {n.canStaff ? (
        <p className="mt-2 text-sm text-muted">
          <Link to="/venue" className="text-champagne">
            {t(n.lang, "venueDashboard")}
          </Link>
        </p>
      ) : null}
      {err ? <p className="mt-3 text-sm text-bad">{err}</p> : null}
      <ul className="mt-4 grid gap-3">
        {rows.length === 0 ? <li className="text-sm text-muted">{t(n.lang, "emptyMine")}</li> : null}
        {rows.map((b) => {
          const venue = n.venueById(b.venue_id);
          const table = n.tableById(b.table_id);
          return (
            <li key={b.id} className="glass-card rounded-[1.4rem] p-4">
              <BookingBody booking={b} staff={false} now={tick} />
              <div className="mt-3 grid grid-cols-2 gap-2">
                {venue ? (
                  <Button
                    variant="quiet"
                    onClick={() => n.open({ name: "venue", id: venue.id })}
                  >
                    {t(n.lang, "rebook")}
                  </Button>
                ) : null}
                {venue ? (
                  <a
                    className="glass-card flex h-11 items-center justify-center rounded-2xl text-sm"
                    href={lineShareUrl(
                      inviteText({
                        venueName: n.nameOf(venue),
                        when: formatWhen(b.starts_at, "th"),
                        tableName: table?.name,
                        guests: b.guest_count,
                        reference: b.booking_reference,
                      }),
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t(n.lang, "shareFriends")}
                  </a>
                ) : null}
              </div>
              {b.status === "pending" || b.status === "confirmed" ? (
                <Button className="mt-3" variant="line" onClick={() => void act(b.id)}>
                  {t(n.lang, "cancel")}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BookingBody({ booking, staff, now }: { booking: Booking; staff: boolean; now?: Date }) {
  const n = useNight();
  const venue = n.venueById(booking.venue_id);
  const table = n.tableById(booking.table_id);
  const statusKey = `status_${booking.status}` as CopyKey;
  const clock = now ?? n.now ?? new Date();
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
      <ol className="mt-3 grid grid-cols-3 gap-1 text-[11px] text-faint">
        <li className="rounded-xl bg-white/6 px-2 py-2 text-ok">{t(n.lang, "trackSent")}</li>
        <li className={cn("rounded-xl bg-white/6 px-2 py-2", booking.status === "pending" ? "text-warn" : "text-muted")}>{t(n.lang, "trackHold")}</li>
        <li className={cn("rounded-xl bg-white/6 px-2 py-2", booking.status !== "pending" ? "text-cyan" : "text-faint")}>{t(n.lang, "trackDone")}</li>
      </ol>
      {booking.status === "pending" && booking.hold_expires_at ? (
        <p className="mt-2 text-xs text-warn tabular-nums">
          {Date.parse(booking.hold_expires_at) <= clock.getTime()
            ? t(n.lang, "holdGone")
            : t(n.lang, "holdLeft", { t: remainLabel(booking.hold_expires_at, clock) })}
        </p>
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
    <div className="px-4 py-4 pb-[calc(5.4rem+env(safe-area-inset-bottom))]">
      <h2 className="font-display text-3xl">{t(n.lang, "inbox")}</h2>
      <ul className="mt-4 grid gap-2">
        {threads.length === 0 ? <li className="text-sm text-muted">{t(n.lang, "emptyChat")}</li> : null}
        {threads.map((th) => {
          const venue = n.venueById(th.venueId);
          return (
            <li key={`${th.venueId}:${th.customerId}`}>
              <button
                type="button"
                className="glass-card w-full rounded-2xl p-4 text-left"
                onClick={() => n.open({ name: "thread", venueId: th.venueId, customerId: th.customerId })}
              >
                <p className="text-sm font-medium">
                  {venue ? n.nameOf(venue) : th.venueId}
                  {n.canStaff && th.customerId !== n.selfId ? ` · ${th.customerId.slice(0, 8)}` : ""}
                </p>
                <p className="mt-1 truncate text-sm text-muted">{th.last}</p>
                <p className="mt-2 text-xs text-faint tabular-nums">
                  {formatWhen(th.at, n.lang)}
                  {th.unread ? ` · ${t(n.lang, "unread")} ${th.unread}` : ""}
                </p>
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

  useEffect(() => {
    void n.markThreadRead(venueId, customerId);
  }, [venueId, customerId]);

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
    <div className="flex min-h-0 flex-1 flex-col pb-[calc(4.9rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-2 border-b border-white/10 px-2 py-2">
        <Back />
        <p className="truncate text-sm font-medium">{venue ? n.nameOf(venue) : t(n.lang, "thread")}</p>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {msgs.length === 0 ? <p className="text-sm text-muted">{t(n.lang, "emptyChat")}</p> : null}
        {msgs.map((m) => {
          const mine = n.canStaff && customerId !== n.selfId ? m.sender_role === "venue" : m.sender_role === "customer";
          return (
            <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm", mine ? "glow-cta" : "glass-card text-fg")}>
                <p>{m.body}</p>
                <p className={cn("mt-1 text-xs tabular-nums", mine ? "text-ink" : "text-faint")}>{formatClock(m.created_at)}</p>
              </div>
            </div>
          );
        })}
      </div>
      {err ? <p className="px-4 text-sm text-bad">{err}</p> : null}
      <form
        className="flex gap-2 border-t border-white/10 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t(n.lang, "msgPh")}
          className="h-11 min-w-0 flex-1 rounded-full border border-white/12 bg-white/5 px-3 text-sm outline-none focus:border-neon"
        />
        <Button type="submit" aria-label={t(n.lang, "sendMsg")}>
          <Send className="size-4" strokeWidth={2} />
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
  const watchedEvents = n.events.filter((ev) => n.watchedIds.includes(ev.venue_id));
  return (
    <div className="px-4 py-4 pb-[calc(5.4rem+env(safe-area-inset-bottom))]">
      <h2 className="font-display text-3xl">{t(n.lang, "alerts")}</h2>
      {watchedEvents.length > 0 ? (
        <ul className="mt-4 grid gap-2">
          {watchedEvents.map((ev) => {
            const venue = n.venueById(ev.venue_id);
            return (
              <li key={`watch-${ev.id}`}>
                <button
                  type="button"
                  className="glass-card w-full rounded-2xl p-4 text-left"
                  onClick={() => venue && n.open({ name: "venue", id: venue.id })}
                >
                  <p className="text-sm font-medium">{t(n.lang, "watchPromoTitle")}</p>
                  <p className="mt-1 text-sm text-muted">
                    {venue ? n.nameOf(venue) : ev.venue_id} · {n.lang === "th" ? ev.title_th || ev.title_en : ev.title_en || ev.title_th}
                  </p>
                  <p className="mt-2 text-xs text-faint">{t(n.lang, "watchPromoBody")}</p>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <ul className="mt-4 grid gap-2">
        {rows.length === 0 && watchedEvents.length === 0 ? <li className="text-sm text-muted">{t(n.lang, "emptyAlerts")}</li> : null}
        {rows.map((note) => (
          <li key={note.id} className="glass-card rounded-2xl p-4">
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
  const [msg, setMsg] = useState<string | null>(null);
  const saved = n.venues.filter((v) => n.isFav(v.id));

  useEffect(() => {
    setForm(n.contact);
  }, [n.contact.full_name, n.contact.phone, n.mode, n.viewAs]);

  return (
    <div className="grid gap-6 px-4 py-4 pb-[calc(5.4rem+env(safe-area-inset-bottom))]">
      <div>
        <h2 className="font-display text-3xl">{t(n.lang, "profile")}</h2>
        <p className="mt-1 text-xs text-faint">{n.signedIn ? n.email : n.mode === "live" ? t(n.lang, "guestLive") : t(n.lang, "demo")}</p>
        {n.signedIn && n.liveRole ? <p className="mt-1 text-xs text-muted">{n.liveRole}</p> : null}
      </div>
      <div className="grid gap-2">
        <h3 className="text-sm font-medium text-muted">{t(n.lang, "savedVenues")}</h3>
        {saved.length === 0 ? <p className="text-sm text-faint">{t(n.lang, "emptySaved")}</p> : null}
        {saved.map((v) => (
          <button
            key={v.id}
            type="button"
            className="glass-card flex items-center gap-3 rounded-2xl p-2 text-left"
            onClick={() => n.open({ name: "venue", id: v.id })}
          >
            <img src={v.cover} alt="" className="size-12 rounded-xl object-cover" />
            <span className="text-sm font-medium">{n.nameOf(v)}</span>
          </button>
        ))}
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
        {n.liveRole === "admin" ? (
          <Link to="/admin" className="glass-card flex h-11 items-center justify-center rounded-2xl text-sm font-medium text-fg">
            {t(n.lang, "adminTitle")}
          </Link>
        ) : null}
      {n.signedIn ? (
          <Button variant="line" onClick={() => void n.disconnect()}>
            {t(n.lang, "signOut")}
          </Button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Link to="/login" className="glow-cta flex h-11 items-center justify-center rounded-2xl text-sm font-medium">
              {t(n.lang, "loginCustomerTitle")}
            </Link>
            <Link to="/venue/login" className="glass-card flex h-11 items-center justify-center rounded-2xl text-sm font-medium text-fg">
              {t(n.lang, "loginVenueTitle")}
            </Link>
          </div>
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
    customerName: customerName.trim() || n.contact.full_name,
  });
  const line = lineChatUrl(venue, text);
  const facebook = messengerChatUrl(venue, text);
  return (
    <div className="mt-3 grid gap-2">
      {line || facebook ? <p className="text-xs text-faint">{t(n.lang, "chatHandoffHint")}</p> : null}
      {line || facebook ? (
        <div className={cn("grid gap-2", line && facebook ? "grid-cols-2" : "grid-cols-1")}>
          {line ? (
            <a
              className="flex h-11 items-center justify-center rounded-full bg-[#06c755] text-sm font-medium text-white"
              href={line}
              target="_blank"
              rel="noreferrer"
            >
              {t(n.lang, "sendLine")}
            </a>
          ) : null}
          {facebook ? (
            <a
              className="flex h-11 items-center justify-center rounded-full bg-[#1877f2] text-sm font-medium text-white"
              href={facebook}
              target="_blank"
              rel="noreferrer"
            >
              {t(n.lang, "sendFacebook")}
            </a>
          ) : null}
        </div>
      ) : null}
      <button
        type="button"
        className="glass-btn h-11 rounded-full text-sm text-white"
        onClick={() => {
          void navigator.clipboard.writeText(venueShareUrl(venue)).then(() => n.flash(t(n.lang, "shareCopied")));
        }}
      >
        {t(n.lang, "shareVenue")}
      </button>
    </div>
  );
}

function Back(_props: { overlay?: boolean } = {}) {
  const n = useNight();
  return (
    <button
      type="button"
      onClick={() => n.back()}
      className="glass-btn flex h-11 items-center gap-1 rounded-full px-3 text-sm text-white"
    >
      <ChevronLeft className="size-4" strokeWidth={2} />
      {t(n.lang, "back")}
    </button>
  );
}
