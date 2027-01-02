import type { Lang, Venue } from "./types";

export type VenueFacts = {
  min_spend_thb: number | null;
  dress_code_th: string;
  dress_code_en: string;
  vibe_th: string;
  vibe_en: string;
};

const FACTS: Record<string, VenueFacts> = {
  "baan-lao": {
    min_spend_thb: 400,
    dress_code_th: "สบาย ๆ รองเท้าแตะได้",
    dress_code_en: "Casual, sandals ok",
    vibe_th: "เพลงไทยช้า คุยกันได้",
    vibe_en: "Slow Thai sets, easy to talk",
  },
  "bueng-roof": {
    min_spend_thb: 600,
    dress_code_th: "สมาร์ทแคชชวล",
    dress_code_en: "Smart casual",
    vibe_th: "ลมดี วิวบึง",
    vibe_en: "Breeze and lake view",
  },
  "solo-room": {
    min_spend_thb: 800,
    dress_code_th: "สุภาพ ไม่ใส่รองเท้าแตะ",
    dress_code_en: "Neat, no flip-flops",
    vibe_th: "ไฟต่ำ ค็อกเทล",
    vibe_en: "Low light, cocktails",
  },
  "stage-khon": {
    min_spend_thb: 350,
    dress_code_th: "สบาย ๆ",
    dress_code_en: "Casual",
    vibe_th: "วงสดเกือบทุกคืน",
    vibe_en: "Live bands most nights",
  },
  "lang-maan": {
    min_spend_thb: 1500,
    dress_code_th: "แต่งตัวไปคลับ ห้ามรองเท้าแตะ",
    dress_code_en: "Club dress, no flip-flops",
    vibe_th: "ห้องมืด โต๊ะวีไอพี",
    vibe_en: "Dark room, VIP tables",
  },
  "casa-notte": {
    min_spend_thb: 500,
    dress_code_th: "สมาร์ทแคชชวล",
    dress_code_en: "Smart casual",
    vibe_th: "ดินเนอร์และแจ๊ส",
    vibe_en: "Dinner and jazz",
  },
  "rabiang-mai": {
    min_spend_thb: 300,
    dress_code_th: "สบาย ๆ",
    dress_code_en: "Casual",
    vibe_th: "ระเบียงไม้ อะคูสติก",
    vibe_en: "Timber deck, acoustic",
  },
  "hong-muet": {
    min_spend_thb: 300,
    dress_code_th: "สบาย ๆ",
    dress_code_en: "Casual",
    vibe_th: "บาร์แคบ ไฟต่ำ",
    vibe_en: "Narrow bar, low light",
  },
  "u-bar-campus": {
    min_spend_thb: 250,
    dress_code_th: "สบาย ๆ",
    dress_code_en: "Casual",
    vibe_th: "ใกล้มหาวิทยาลัย",
    vibe_en: "Near campus",
  },
};

export function factsOf(venue: Venue): VenueFacts {
  const fallback = FACTS[venue.slug] ?? {
    min_spend_thb: venue.price_level * 250,
    dress_code_th: "สมาร์ทแคชชวล",
    dress_code_en: "Smart casual",
    vibe_th: "ร้านกลางคืนขอนแก่น",
    vibe_en: "Khon Kaen nightlife",
  };
  return {
    min_spend_thb: venue.min_spend_thb ?? fallback.min_spend_thb,
    dress_code_th: venue.dress_code_th?.trim() || fallback.dress_code_th,
    dress_code_en: venue.dress_code_en?.trim() || fallback.dress_code_en,
    vibe_th: venue.vibe_th?.trim() || fallback.vibe_th,
    vibe_en: venue.vibe_en?.trim() || fallback.vibe_en,
  };
}

export function dressOf(venue: Venue, lang: Lang): string {
  const facts = factsOf(venue);
  return lang === "th" ? facts.dress_code_th : facts.dress_code_en;
}

export function vibeOf(venue: Venue, lang: Lang): string {
  const facts = factsOf(venue);
  return lang === "th" ? facts.vibe_th : facts.vibe_en;
}

const MOOD_ALIASES: Record<string, string[]> = {
  แจ๊ส: ["แจ๊ส", "jazz"],
  jazz: ["jazz", "แจ๊ส"],
  สด: ["สด", "live", "live_music", "ดนตรีสด"],
  live: ["live", "สด", "live_music", "ดนตรีสด"],
  ชิล: ["ชิล", "ชิลล์", "chill"],
  วิว: ["วิว", "view", "outdoor"],
};

export function venueSearchHay(venue: Venue): string {
  const facts = factsOf(venue);
  return [
    venue.name_th,
    venue.name_en,
    venue.district,
    venue.address,
    venue.category,
    venue.vibe_th,
    venue.vibe_en,
    facts.vibe_th,
    facts.vibe_en,
    venue.description_th,
    venue.description_en,
    ...(venue.facilities ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function venueMatchesMood(venue: Venue, mood: string): boolean {
  const needle = mood.trim().toLowerCase();
  if (!needle) return true;
  const hay = venueSearchHay(venue);
  const aliases = MOOD_ALIASES[mood] ?? MOOD_ALIASES[needle] ?? [needle];
  return aliases.some((alias) => hay.includes(alias.toLowerCase()));
}

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (n: number) => (n * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

export function crowdKey(free: number, total: number): "crowdOpen" | "crowdBusy" | "crowdFull" {
  if (total <= 0) return "crowdOpen";
  const ratio = free / total;
  if (ratio >= 0.55) return "crowdOpen";
  if (ratio >= 0.25) return "crowdBusy";
  return "crowdFull";
}

export function formatKm(km: number, lang: Lang): string {
  if (km < 1) return lang === "th" ? `${Math.round(km * 1000)} ม.` : `${Math.round(km * 1000)} m`;
  return lang === "th" ? `${km.toFixed(1)} กม.` : `${km.toFixed(1)} km`;
}
