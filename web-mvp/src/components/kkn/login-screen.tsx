import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button, Field } from "@/components/ui/button";
import { useNight } from "@/components/kkn/provider";
import { t } from "@/lib/kkn/i18n";
import type { LoginSide } from "@/lib/kkn/types";

export function LoginScreen({ side }: { side: LoginSide }) {
  const n = useNight();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const venue = side === "venue";

  async function submit(kind: "in" | "up") {
    setBusy(true);
    setMsg(null);
    const res = kind === "in" ? await n.connect(email, password, side) : await n.register(email, password, fullName, phone);
    setBusy(false);
    if (!res.ok) {
      if (res.code === "no_venue_permission") {
        void navigate({ to: "/venue/onboard" });
        return;
      }
      if (res.code === "confirm_email") {
        setMsg(n.lang === "th" ? "ต้องยืนยันอีเมลก่อนเข้าใช้งาน" : "Confirm the email before signing in");
        return;
      }
      setMsg(res.message || t(n.lang, "err.unknown"));
      return;
    }
    void navigate({ to: venue ? (kind === "up" ? "/venue/onboard" : "/venue") : "/" });
  }

  function demo() {
    n.enterDemo(side);
    void navigate({ to: venue ? "/venue" : "/" });
  }

  return (
    <div className="bg-bg text-fg lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1fr)_440px_minmax(0,1fr)]">
      <aside className="hidden h-dvh flex-col justify-between px-12 py-14 lg:flex">
        <div>
          <p className="text-xs font-medium tracking-[0.28em] text-cyan">KHON KAEN NIGHT</p>
          <h1 className="font-display mt-4 max-w-md text-5xl leading-tight tracking-tight">{t(n.lang, venue ? "loginVenueTitle" : "loginCustomerTitle")}</h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">{t(n.lang, venue ? "loginVenueBody" : "loginCustomerBody")}</p>
        </div>
        <p className="text-xs text-faint">{t(n.lang, "asideMeta")}</p>
      </aside>
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[440px] flex-col overflow-x-hidden lg:border-x lg:border-white/10">
        <header className="glass sticky top-0 z-20 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-xl">{t(n.lang, "appName")}</p>
            <div className="glass-btn flex h-11 overflow-hidden rounded-full p-0.5">
              <button className={`rounded-full px-3 text-xs font-medium ${n.lang === "th" ? "glass-lens text-white" : "text-white/70"}`} onClick={() => n.setLang("th")} type="button">
                TH
              </button>
              <button className={`rounded-full px-3 text-xs font-medium ${n.lang === "en" ? "glass-lens text-white" : "text-white/70"}`} onClick={() => n.setLang("en")} type="button">
                EN
              </button>
            </div>
          </div>
          <div className="glass-btn mt-3 grid h-11 grid-cols-2 rounded-full p-1">
            <Link
              to="/login"
              className={`flex items-center justify-center rounded-full text-sm font-medium ${venue ? "text-white/70" : "glass-lens text-white"}`}
            >
              {t(n.lang, "customerLoginCta")}
            </Link>
            <Link
              to="/venue/login"
              className={`flex items-center justify-center rounded-full text-sm font-medium ${venue ? "glass-lens text-white" : "text-white/70"}`}
            >
              {t(n.lang, "venueLoginCta")}
            </Link>
          </div>
        </header>
        <main className="grid gap-4 px-4 py-6">
          <div>
            <h2 className="font-display text-3xl">{t(n.lang, venue ? "loginVenueTitle" : "loginCustomerTitle")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t(n.lang, venue ? "loginVenueBody" : "loginCustomerBody")}</p>
          </div>
          <Field label={t(n.lang, "email")} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field label={t(n.lang, "password")} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Field label={t(n.lang, "signupName")} value={fullName} onChange={(e) => setFullName(e.target.value)} />
          {venue ? null : <Field label={t(n.lang, "signupPhone")} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}
          <Button size="full" disabled={busy} onClick={() => void submit("in")}>
            {t(n.lang, "signIn")}
          </Button>
          <Button size="full" variant="line" disabled={busy} onClick={() => void submit("up")}>
            {t(n.lang, venue ? "venueSignup" : "signUp")}
          </Button>
          <Button size="full" variant="quiet" onClick={demo}>
            {t(n.lang, venue ? "demoStaffLogin" : "demoCustomerLogin")}
          </Button>
          {msg ? (
            <p className="text-sm text-bad" role="alert">
              {msg}
            </p>
          ) : null}
          <Link to="/" className="text-center text-sm text-muted">
            {t(n.lang, "backToFeed")}
          </Link>
        </main>
      </div>
      <div className="hidden lg:block" />
    </div>
  );
}
