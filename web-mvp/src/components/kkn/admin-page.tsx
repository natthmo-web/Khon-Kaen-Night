import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button, Field } from "@/components/ui/button";
import { useNight } from "@/components/kkn/provider";
import { adminSetSponsored, adminSetVenueStatus, fetchAdminVenues, type AdminVenueRow } from "@/lib/kkn/live";
import { t } from "@/lib/kkn/i18n";

export function AdminPage() {
  const n = useNight();
  const [rows, setRows] = useState<AdminVenueRow[] | null>(null);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function reload() {
    setRows(await fetchAdminVenues());
  }

  useEffect(() => {
    if (!n.authReady || n.liveRole !== "admin") return;
    void reload();
  }, [n.authReady, n.liveRole]);

  if (!n.ready || !n.authReady) {
    return (
      <div className="grid min-h-dvh place-items-center px-4 text-sm text-muted">
        {t(n.lang, "splash")}
      </div>
    );
  }

  if (n.liveRole !== "admin") {
    return (
      <div className="grid min-h-dvh place-items-center px-4 text-sm text-muted">
        {t(n.lang, "err.forbidden")}
        <Link to="/" className="mt-3 text-champagne">
          {t(n.lang, "backToFeed")}
        </Link>
      </div>
    );
  }

  const pending = (rows ?? []).filter((v) => v.status === "pending_review" || v.status === "draft");
  const soon = (rows ?? []).filter((v) => {
    if (v.plan !== "trial" || !v.trial_ends_at) return false;
    const left = Date.parse(v.trial_ends_at) - Date.now();
    return left > 0 && left < 7 * 86_400_000;
  });

  async function act(id: string, status: "approved" | "rejected") {
    const res = await adminSetVenueStatus(id, status, reason);
    setMsg(res.ok ? t(n.lang, "saved") : res.message);
    await reload();
  }

  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-[440px] gap-4 px-4 py-6">
      <h1 className="font-display text-3xl">{t(n.lang, "adminTitle")}</h1>
      <Link to="/" className="text-sm text-muted">
        {t(n.lang, "backToFeed")}
      </Link>
      {rows === null ? <p className="text-sm text-muted">{t(n.lang, "splash")}</p> : null}
      <Field label={t(n.lang, "reason")} value={reason} onChange={(e) => setReason(e.target.value)} />
      {msg ? <p className="text-sm text-muted">{msg}</p> : null}
      <section>
        <h2 className="text-sm font-medium">{t(n.lang, "adminPending")}</h2>
        <ul className="mt-3 grid gap-2">
          {pending.length === 0 ? <li className="text-sm text-muted">{t(n.lang, "adminEmpty")}</li> : null}
          {pending.map((v) => (
            <li key={v.id} className="glass-card rounded-2xl p-3">
              <p className="text-sm font-medium">{v.name_th || v.name_en || v.slug}</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Button onClick={() => void act(v.id, "approved")}>{t(n.lang, "adminApprove")}</Button>
                <Button variant="line" onClick={() => void act(v.id, "rejected")}>
                  {t(n.lang, "adminReject")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="text-sm font-medium">{t(n.lang, "sponsoredTitle")}</h2>
        <ul className="mt-3 grid gap-2">
          {(rows ?? [])
            .filter((v) => v.status === "approved")
            .map((v) => (
              <li key={v.id} className="glass-card flex items-center justify-between rounded-2xl p-3">
                <p className="text-sm">{v.name_th || v.name_en || v.slug}</p>
                <Button
                  variant={v.is_sponsored ? "line" : "primary"}
                  onClick={() => {
                    void adminSetSponsored(v.id, !v.is_sponsored, v.is_sponsored ? null : 1).then(() => reload());
                  }}
                >
                  {v.is_sponsored ? t(n.lang, "adminUnsponsor") : t(n.lang, "adminSponsor")}
                </Button>
              </li>
            ))}
        </ul>
      </section>
      <section>
        <h2 className="text-sm font-medium">{t(n.lang, "adminTrials")}</h2>
        <ul className="mt-3 grid gap-2">
          {soon.length === 0 ? <li className="text-sm text-muted">{t(n.lang, "adminEmpty")}</li> : null}
          {soon.map((v) => (
            <li key={v.id} className="glass-card rounded-2xl p-3 text-sm">
              {v.name_th || v.name_en || v.slug} · {v.trial_ends_at ? new Date(v.trial_ends_at).toLocaleString("th-TH") : ""}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
