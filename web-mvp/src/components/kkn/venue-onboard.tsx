import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button, Field } from "@/components/ui/button";
import { useNight } from "@/components/kkn/provider";
import { t } from "@/lib/kkn/i18n";
import type { Category } from "@/lib/kkn/types";

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const CATS: Category[] = ["pub", "bar", "nightclub", "lounge", "live_music", "restaurant", "entertainment"];

export function VenueOnboard() {
  const n = useNight();
  const navigate = useNavigate();
  const [nameTh, setNameTh] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [category, setCategory] = useState<Category>("bar");
  const [hours, setHours] = useState<Record<string, string>>({
    mon: "18:00-02:00",
    tue: "18:00-02:00",
    wed: "18:00-02:00",
    thu: "18:00-02:00",
    fri: "18:00-02:00",
    sat: "18:00-02:00",
    sun: "18:00-02:00",
  });
  const [lineId, setLineId] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [address, setAddress] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!n.authReady) return;
    if (!n.signedIn) {
      void navigate({ to: "/venue/login" });
      return;
    }
    setBusy(true);
    setMsg(null);
    const res = await n.submitVenue({
      nameTh,
      nameEn,
      category,
      hours,
      lineId,
      facebookUrl,
      coverUrl,
      phone,
      district,
      address,
    });
    setBusy(false);
    if (!res.ok) {
      setMsg(res.message || t(n.lang, (`err.${res.code}` as "err.unknown")));
      return;
    }
    n.flash(t(n.lang, "venuePending"));
    void navigate({ to: "/venue" });
  }

  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-[440px] gap-3 px-4 py-6">
      <h1 className="font-display text-3xl">{t(n.lang, "venueOnboardTitle")}</h1>
      <p className="text-sm text-muted">{t(n.lang, "venueOnboardBody")}</p>
      {!n.authReady ? (
        <p className="text-sm text-muted">{t(n.lang, "splash")}</p>
      ) : !n.signedIn ? (
        <Link to="/venue/login" className="glow-cta flex h-11 items-center justify-center rounded-2xl text-sm font-medium">
          {t(n.lang, "venueLoginCta")}
        </Link>
      ) : null}
      <Field label={t(n.lang, "venueNameTh")} value={nameTh} onChange={(e) => setNameTh(e.target.value)} />
      <Field label={t(n.lang, "venueNameEn")} value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-muted">{t(n.lang, "venueCategory")}</span>
        <select className="h-11 w-full rounded-2xl border border-white/12 bg-white/5 px-3 text-sm" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
          {CATS.map((c) => (
            <option key={c} value={c}>
              {t(n.lang, `cat_${c}` as "cat_bar")}
            </option>
          ))}
        </select>
      </label>
      <p className="text-xs text-faint">{t(n.lang, "venueHoursHint")}</p>
      {DAYS.map((day) => (
        <Field key={day} label={day} value={hours[day] ?? ""} onChange={(e) => setHours((prev) => ({ ...prev, [day]: e.target.value }))} />
      ))}
      <Field label={t(n.lang, "venueLine")} value={lineId} onChange={(e) => setLineId(e.target.value)} />
      <Field label={t(n.lang, "venueFacebook")} value={facebookUrl} onChange={(e) => setFacebookUrl(e.target.value)} />
      <Field label={t(n.lang, "venueCover")} value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} />
      <Field label={t(n.lang, "phone")} value={phone} onChange={(e) => setPhone(e.target.value)} />
      <Field label={t(n.lang, "venueDistrict")} value={district} onChange={(e) => setDistrict(e.target.value)} />
      <Field label={t(n.lang, "venueAddress")} value={address} onChange={(e) => setAddress(e.target.value)} />
      {msg ? <p className="text-sm text-bad">{msg}</p> : null}
      <Button size="full" disabled={busy} onClick={() => void submit()}>
        {t(n.lang, "venueSubmit")}
      </Button>
      <Link to="/venue" className="text-center text-sm text-muted">
        {t(n.lang, "venueDashboard")}
      </Link>
    </div>
  );
}
