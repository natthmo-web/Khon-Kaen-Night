import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button, Field, TextArea } from "@/components/ui/button";
import { useNight } from "@/components/kkn/provider";
import { t, type CopyKey } from "@/lib/kkn/i18n";
import { atBkk, bkkYmd, defaultNight, formatClock, formatWhen, hoursMissing } from "@/lib/kkn/time";
import type { Booking } from "@/lib/kkn/types";
import { cn } from "@/lib/cn";

export function VenueDashboard() {
  const n = useNight();
  const navigate = useNavigate();
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [titleTh, setTitleTh] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [desc, setDesc] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const def = defaultNight(n.now ?? new Date());
  const [ymd, setYmd] = useState(def.ymd);
  const [hm, setHm] = useState(def.hm);
  const [publish, setPublish] = useState(true);

  useEffect(() => {
    if (!n.ready || !n.authReady) return;
    if (n.mode === "live" && !n.signedIn) {
      n.flash(t(n.lang, "needVenueLogin"));
      void navigate({ to: "/venue/login" });
      return;
    }
    if (!n.canStaff) {
      void navigate({ to: "/venue/onboard" });
      return;
    }
    if (n.viewAs !== "staff") n.setViewAs("staff");
  }, [n.ready, n.authReady, n.mode, n.signedIn, n.canStaff, n.lang, n.viewAs, n.setViewAs, n.flash, navigate]);

  if (!n.ready || !n.authReady || !n.canStaff) {
    return (
      <div className="grid min-h-dvh place-items-center px-4 text-sm text-muted">
        {t(n.lang, "splash")}
      </div>
    );
  }

  const venue = n.selectedVenueId ? n.venueById(n.selectedVenueId) : undefined;
  const tables = n.tables.filter((tb) => tb.venue_id === n.selectedVenueId);
  const queue = n.queue();

  async function act(kind: "confirm" | "reject" | "complete" | "cancelStaff" | "seated" | "no_show", id: string) {
    setErr(null);
    const res = await n.setStatus(
      id,
      kind === "confirm"
        ? "confirmed"
        : kind === "reject"
          ? "rejected"
          : kind === "complete"
            ? "completed"
            : kind === "seated"
              ? "seated"
              : kind === "no_show"
                ? "no_show"
                : "cancelled",
      null,
      kind === "reject" ? reason : null,
    );
    if (!res.ok) {
      setErr(res.code === "forbidden" ? t(n.lang, "noVenuePermission") : t(n.lang, "err.unknown"));
      return;
    }
    setRejecting(null);
    setReason("");
  }

  async function savePromo() {
    if (!n.selectedVenueId) return;
    const res = await n.savePromo({
      id: editing ?? undefined,
      venueId: n.selectedVenueId,
      titleTh,
      titleEn,
      descriptionTh: desc,
      descriptionEn: desc,
      startAt: atBkk(ymd, hm).toISOString(),
      status: publish ? "published" : "draft",
    });
    if (!res.ok) {
      setErr(res.code === "forbidden" ? t(n.lang, "noVenuePermission") : t(n.lang, "err.unknown"));
      return;
    }
    setTitleTh("");
    setTitleEn("");
    setDesc("");
    setEditing(null);
    n.flash(t(n.lang, "saved"));
  }

  function resetPromo() {
    setTitleTh("");
    setTitleEn("");
    setDesc("");
    setEditing(null);
    setPublish(true);
    const next = defaultNight(n.now ?? new Date());
    setYmd(next.ymd);
    setHm(next.hm);
  }

  return (
    <div className="bg-bg text-fg lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1fr)_440px_minmax(0,1fr)]">
      <aside className="hidden h-dvh flex-col justify-between px-12 py-14 lg:flex">
        <div>
          <p className="text-xs font-medium tracking-[0.28em] text-cyan">KHON KAEN NIGHT</p>
          <h1 className="font-display mt-4 max-w-md text-5xl leading-tight tracking-tight">{t(n.lang, "venueDashboard")}</h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">{t(n.lang, "manageHint")}</p>
        </div>
        <p className="text-xs text-faint">{t(n.lang, "asideMeta")}</p>
      </aside>
      <div className="relative mx-auto flex h-dvh w-full max-w-[440px] flex-col overflow-x-hidden lg:border-x lg:border-white/10">
        <header className="glass sticky top-0 z-20 shrink-0 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-display text-xl">{t(n.lang, "venueDashboard")}</p>
              <p className="text-xs text-faint">
                {venue ? n.nameOf(venue) : t(n.lang, "pickVenue")}
                {venue && venue.status !== "approved" ? ` · ${t(n.lang, "venuePending")}` : ""}
                {venue && hoursMissing(venue.opening_hours) ? ` · ${t(n.lang, "hoursMissing")}` : ""}
              </p>
            </div>
            <Link to="/" className="glass-btn flex h-11 items-center rounded-full px-3 text-xs text-white">
              {t(n.lang, "backToFeed")}
            </Link>
          </div>
          {n.banner ? (
            <p className="mt-3 rounded-md bg-panel-2 px-3 py-2 text-sm" role="status">
              {n.banner}
            </p>
          ) : null}
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {n.staffVenues.length > 1 ? (
            <label className="mb-4 block">
              <span className="mb-1 block text-xs font-medium text-muted">{t(n.lang, "pickVenue")}</span>
              <select
                className="h-11 w-full rounded-2xl border border-white/12 bg-white/5 px-3 text-sm"
                value={n.selectedVenueId ?? ""}
                onChange={(e) => n.setSelectedVenueId(e.target.value)}
              >
                {n.staffVenues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {n.nameOf(v)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <section className="glass-card mb-6 rounded-[1.4rem] p-4">
            <h2 className="text-sm font-medium">{t(n.lang, "staffTonight")}</h2>
            <p className="mt-2 text-sm text-muted">
              {t(n.lang, "pendingCount", { n: queue.filter((b) => b.status === "pending").length })}
              {" · "}
              {t(n.lang, "confirmedCount", { n: queue.filter((b) => b.status === "confirmed").length })}
            </p>
          </section>

          <section className="mb-6">
            <h2 className="text-sm font-medium">{t(n.lang, "venueInbox")}</h2>
            <ul className="mt-3 grid gap-2">
              {n.threads().filter((th) => !n.selectedVenueId || th.venueId === n.selectedVenueId).length === 0 ? (
                <li className="text-sm text-muted">{t(n.lang, "emptyChat")}</li>
              ) : null}
              {n
                .threads()
                .filter((th) => !n.selectedVenueId || th.venueId === n.selectedVenueId)
                .map((th) => (
                  <VenueThread key={`${th.venueId}:${th.customerId}`} venueId={th.venueId} customerId={th.customerId} last={th.last} unread={th.unread} />
                ))}
            </ul>
          </section>

          <section>
            <h2 className="text-sm font-medium">{t(n.lang, "queue")}</h2>
            {err ? <p className="mt-2 text-sm text-bad">{err}</p> : null}
            <ul className="mt-3 grid gap-3">
              {queue.length === 0 ? <li className="text-sm text-muted">{t(n.lang, "emptyQueue")}</li> : null}
              {queue.map((b) => (
                <QueueCard
                  key={b.id}
                  booking={b}
                  rejecting={rejecting === b.id}
                  reason={reason}
                  onReason={setReason}
                  onRejectToggle={() => setRejecting(rejecting === b.id ? null : b.id)}
                  onAct={act}
                />
              ))}
            </ul>
          </section>

          <section className="mt-8">
            <h2 className="text-sm font-medium">{t(n.lang, "tablesAvail")}</h2>
            {n.canManage ? null : <p className="mt-2 text-xs text-muted">{t(n.lang, "staffOnlyTables")}</p>}
            <ul className="mt-3 grid gap-2">
              {tables.map((tb) => (
                <li key={tb.id} className="glass-card flex items-center justify-between rounded-2xl px-3 py-2">
                  <div>
                    <p className="text-sm font-medium">{tb.name}</p>
                    <p className="text-xs text-faint">
                      {tb.is_active ? t(n.lang, "tableOpen") : t(n.lang, "tableClosed")} · {t(n.lang, "people", { n: tb.capacity })}
                    </p>
                  </div>
                  <Button
                    variant={tb.is_active ? "line" : "primary"}
                    disabled={!n.canManage}
                    onClick={() => void n.setTableActive(tb.id, !tb.is_active)}
                  >
                    {tb.is_active ? t(n.lang, "tableClosed") : t(n.lang, "tableOpen")}
                  </Button>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8 mb-8">
            <h2 className="text-sm font-medium">{t(n.lang, "promotions")}</h2>
            <ul className="mt-3 grid gap-2">
              {n.venueEvents.length === 0 ? <li className="text-sm text-muted">{t(n.lang, "emptyPromos")}</li> : null}
              {n.venueEvents.map((ev) => (
                <li key={ev.id} className="glass-card rounded-2xl p-3">
                  <p className="text-sm font-medium">{n.lang === "th" ? ev.title_th || ev.title_en : ev.title_en || ev.title_th}</p>
                  <p className="mt-1 text-xs text-faint tabular-nums">{formatWhen(ev.start_at, n.lang)}</p>
                  <p className="mt-1 text-xs text-muted">{ev.status === "published" || !ev.status ? t(n.lang, "promoPublish") : t(n.lang, "promoDraft")}</p>
                  {n.canManage ? (
                    <Button
                      className="mt-2"
                      variant="quiet"
                      onClick={() => {
                        setEditing(ev.id);
                        setTitleTh(ev.title_th);
                        setTitleEn(ev.title_en);
                        setDesc(ev.description_th ?? "");
                        setYmd(bkkYmd(new Date(ev.start_at)));
                        setHm(formatClock(ev.start_at));
                        setPublish((ev.status ?? "published") === "published");
                      }}
                    >
                      {t(n.lang, "promoEdit")}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
            {n.canManage ? (
              <div className="mt-4 grid gap-3">
                <p className="text-xs text-muted">{editing ? t(n.lang, "promoEditing") : t(n.lang, "promoNew")}</p>
                <Field label={t(n.lang, "promoTitleTh")} value={titleTh} onChange={(e) => setTitleTh(e.target.value)} />
                <Field label={t(n.lang, "promoTitleEn")} value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
                <TextArea label={t(n.lang, "note")} value={desc} onChange={(e) => setDesc(e.target.value)} />
                <div className="grid grid-cols-2 gap-2">
                  <Field label={t(n.lang, "date")} type="date" value={ymd} onChange={(e) => setYmd(e.target.value)} />
                  <Field label={t(n.lang, "promoStart")} type="time" value={hm} onChange={(e) => setHm(e.target.value)} />
                </div>
                <label className="flex h-11 items-center gap-2 text-sm">
                  <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
                  {t(n.lang, "promoPublish")}
                </label>
                <Button size="full" onClick={() => void savePromo()}>
                  {editing ? t(n.lang, "promoEdit") : t(n.lang, "promoNewCta")}
                </Button>
                {editing ? (
                  <Button size="full" variant="quiet" onClick={resetPromo}>
                    {t(n.lang, "promoCancelEdit")}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </section>
          <Button
            variant="line"
            size="full"
            onClick={() => {
              void n.disconnect().then(() => navigate({ to: "/" }));
            }}
          >
            {t(n.lang, "signOut")}
          </Button>
        </main>
      </div>
      <div className="hidden lg:block" />
    </div>
  );
}

function QueueCard({
  booking,
  rejecting,
  reason,
  onReason,
  onRejectToggle,
  onAct,
}: {
  booking: Booking;
  rejecting: boolean;
  reason: string;
  onReason: (v: string) => void;
  onRejectToggle: () => void;
  onAct: (kind: "confirm" | "reject" | "complete" | "cancelStaff" | "seated" | "no_show", id: string) => Promise<void>;
}) {
  const n = useNight();
  const table = n.tableById(booking.table_id);
  return (
    <li className="glass-card rounded-[1.4rem] p-4">
      <p className="text-sm font-medium">{booking.customer_name}</p>
      <p className="mt-1 text-xs text-faint tabular-nums">
        {booking.booking_reference} · {formatWhen(booking.starts_at, n.lang)}
      </p>
      <p className="mt-1 text-xs text-muted">
        {t(n.lang, "table")} {table?.name ?? booking.table_id} · {booking.customer_phone}
      </p>
      <p className={cn("mt-2 text-xs", booking.status === "pending" ? "text-warn" : "text-muted")}>
        {t(n.lang, `status_${booking.status}` as CopyKey)}
      </p>
      {booking.status === "pending" ? (
        <div className="mt-3 grid gap-2">
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => void onAct("confirm", booking.id)}>{t(n.lang, "confirm")}</Button>
            <Button variant="line" onClick={onRejectToggle}>
              {t(n.lang, "reject")}
            </Button>
          </div>
          {rejecting ? (
            <>
              <Field label={t(n.lang, "reason")} value={reason} onChange={(e) => onReason(e.target.value)} />
              <Button variant="danger" onClick={() => void onAct("reject", booking.id)}>
                {t(n.lang, "reject")}
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
      {booking.status === "confirmed" ? (
        <div className="mt-3 grid gap-2">
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => void onAct("seated", booking.id)}>{t(n.lang, "checkIn")}</Button>
            <Button variant="line" onClick={() => void onAct("no_show", booking.id)}>
              {t(n.lang, "noShow")}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="quiet" onClick={() => void onAct("complete", booking.id)}>
              {t(n.lang, "complete")}
            </Button>
            <Button variant="line" onClick={() => void onAct("cancelStaff", booking.id)}>
              {t(n.lang, "cancel")}
            </Button>
          </div>
        </div>
      ) : null}
      {booking.status === "seated" ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button onClick={() => void onAct("complete", booking.id)}>{t(n.lang, "complete")}</Button>
          <Button variant="line" onClick={() => void onAct("cancelStaff", booking.id)}>
            {t(n.lang, "cancel")}
          </Button>
        </div>
      ) : null}
    </li>
  );
}

function VenueThread({
  venueId,
  customerId,
  last,
  unread,
}: {
  venueId: string;
  customerId: string;
  last: string;
  unread: number;
}) {
  const n = useNight();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const msgs = n.messagesFor(venueId, customerId);

  useEffect(() => {
    if (open) void n.markThreadRead(venueId, customerId);
  }, [open, venueId, customerId]);

  return (
    <li className="glass-card rounded-2xl p-3">
      <button type="button" className="w-full text-left" onClick={() => setOpen((v) => !v)}>
        <p className="text-sm font-medium">
          {customerId.slice(0, 8)}
          {unread ? ` · ${t(n.lang, "unread")} ${unread}` : ""}
        </p>
        <p className="mt-1 truncate text-sm text-muted">{last}</p>
      </button>
      {open ? (
        <div className="mt-3 grid gap-2">
          <div className="max-h-48 space-y-2 overflow-y-auto">
            {msgs.map((m) => (
              <p key={m.id} className={cn("rounded-xl px-3 py-2 text-sm", m.sender_role === "venue" ? "glow-cta" : "bg-white/6")}>
                {m.body}
              </p>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void n.sendChat(venueId, customerId, body).then((res) => {
                if (res.ok) setBody("");
              });
            }}
          >
            <input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t(n.lang, "msgPh")}
              className="h-11 min-w-0 flex-1 rounded-full border border-white/12 bg-white/5 px-3 text-sm outline-none"
            />
            <Button type="submit">{t(n.lang, "sendMsg")}</Button>
          </form>
        </div>
      ) : null}
    </li>
  );
}
