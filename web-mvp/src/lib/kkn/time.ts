import type { DayKey, Hours, Lang } from "./types";

const BKK = "Asia/Bangkok";

const WEEKDAY: Record<string, DayKey> = {
  Sun: "sun",
  Mon: "mon",
  Tue: "tue",
  Wed: "wed",
  Thu: "thu",
  Fri: "fri",
  Sat: "sat",
};

export function bkkYmd(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BKK,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function weekdayKey(ymd: string): DayKey {
  const label = new Intl.DateTimeFormat("en-US", {
    timeZone: BKK,
    weekday: "short",
  }).format(new Date(`${ymd}T12:00:00+07:00`));
  return WEEKDAY[label] ?? "mon";
}

export function addDaysYmd(ymd: string, days: number): string {
  return bkkYmd(new Date(new Date(`${ymd}T12:00:00+07:00`).getTime() + days * 86_400_000));
}

export function atBkk(ymd: string, hm: string): Date {
  return new Date(`${ymd}T${hm}:00+07:00`);
}

export function formatWhen(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "th" ? "th-TH" : "en-GB", {
    timeZone: BKK,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

export function formatDay(ymd: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "th" ? "th-TH" : "en-GB", {
    timeZone: BKK,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${ymd}T12:00:00+07:00`));
}

export function formatClock(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: BKK,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

export function hoursLabel(hours: Hours, ymd: string): string {
  const windows = hours[weekdayKey(ymd)] ?? [];
  if (!windows.length) return "—";
  return windows.map((w) => `${w.open}–${w.close}`).join(", ");
}

export function defaultNight(now: Date): { ymd: string; hm: string } {
  const ymd = bkkYmd(now);
  if (atBkk(ymd, "20:00").getTime() > now.getTime() + 15 * 60 * 1000) {
    return { ymd, hm: "20:00" };
  }
  return { ymd: addDaysYmd(ymd, 1), hm: "20:00" };
}

export const START_SLOTS = [
  "17:00",
  "17:30",
  "18:00",
  "18:30",
  "19:00",
  "19:30",
  "20:00",
  "20:30",
  "21:00",
  "21:30",
  "22:00",
  "22:30",
  "23:00",
  "23:30",
];
