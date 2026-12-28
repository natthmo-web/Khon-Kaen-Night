import { assetUrl } from "./assets";
import { addDaysYmd, atBkk, bkkYmd } from "./time";
import type { Hours, NightEvent, Review, Venue, VTable } from "./types";

const late: Hours = {
  mon: [{ open: "18:00", close: "02:00" }],
  tue: [{ open: "18:00", close: "02:00" }],
  wed: [{ open: "18:00", close: "02:00" }],
  thu: [{ open: "18:00", close: "02:00" }],
  fri: [{ open: "18:00", close: "02:00" }],
  sat: [{ open: "18:00", close: "02:00" }],
  sun: [{ open: "18:00", close: "02:00" }],
};

const dinner: Hours = {
  mon: [{ open: "17:00", close: "23:00" }],
  tue: [{ open: "17:00", close: "23:00" }],
  wed: [{ open: "17:00", close: "23:00" }],
  thu: [{ open: "17:00", close: "23:00" }],
  fri: [{ open: "17:00", close: "23:30" }],
  sat: [{ open: "17:00", close: "23:30" }],
  sun: [{ open: "17:00", close: "23:00" }],
};

const music: Hours = {
  mon: [{ open: "19:00", close: "00:00" }],
  tue: [{ open: "19:00", close: "00:00" }],
  wed: [{ open: "19:00", close: "00:00" }],
  thu: [{ open: "19:00", close: "00:30" }],
  fri: [{ open: "19:00", close: "01:00" }],
  sat: [{ open: "19:00", close: "01:00" }],
  sun: [{ open: "19:00", close: "00:00" }],
};

function trialEnd(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

const RAW_VENUES: Omit<Venue, "line_url" | "facebook_url" | "is_sponsored" | "sponsored_rank">[] = [
  {
    id: "v-baan-lao",
    name_th: "บ้านเหล้า",
    name_en: "Baan Lao",
    slug: "baan-lao",
    description_th: "ผับไม้บนศรีจันทร์ เพลงไทยช้า ๆ และโต๊ะโซฟาด้านใน ร้านทดลองของมุมพนักงาน",
    description_en: "A timber pub on Srichan. Slow Thai sets and a sofa row inside. This is the demo staff venue.",
    category: "pub",
    address: "128 ถนนศรีจันทร์",
    district: "ศรีจันทร์",
    province: "Khon Kaen",
    latitude: 16.4312,
    longitude: 102.8358,
    phone: "043-001-128",
    cover: "/covers/pub.jpg",
    status: "approved",
    opening_hours: late,
    price_level: 2,
    facilities: ["parking", "live", "late"],
    line_id: "@baanlao",
    plan: "trial",
    trial_ends_at: trialEnd(10),
  },
  {
    id: "v-bueng",
    name_th: "ดาดฟ้าบึง",
    name_en: "Bueng Roof",
    slug: "bueng-roof",
    description_th: "บาร์ดาดฟ้ามองบึงแก่นนคร ลมแรงหลังสี่ทุ่ม เหมาะกับกลุ่มสี่ถึงหกคน",
    description_en: "A roof bar over Bueng Kaen Nakhon. Best after the wind picks up, for parties of four to six.",
    category: "bar",
    address: "บึงแก่นนคร ฝั่งตะวันตก",
    district: "บึงแก่นนคร",
    province: "Khon Kaen",
    latitude: 16.4248,
    longitude: 102.8432,
    phone: "043-002-210",
    cover: "/covers/roof.jpg",
    status: "approved",
    opening_hours: late,
    price_level: 3,
    facilities: ["outdoor", "parking", "late"],
    line_id: "@buengroof",
    plan: "active",
    trial_ends_at: null,
  },
  {
    id: "v-solo",
    name_th: "โซโล่รูม",
    name_en: "Solo Room",
    slug: "solo-room",
    description_th: "เลานจ์ไฟต่ำใกล้ประตูน้ำ โซฟาหนังและค็อกเทลแก้วสั้น",
    description_en: "A low-light lounge near Pratu Nam. Leather banquettes and short cocktails.",
    category: "lounge",
    address: "42 ซอยประตูน้ำ",
    district: "ประตูน้ำ",
    province: "Khon Kaen",
    latitude: 16.4366,
    longitude: 102.8334,
    phone: "043-003-042",
    cover: "/covers/lounge.jpg",
    status: "approved",
    opening_hours: late,
    price_level: 3,
    facilities: ["vip", "late"],
    line_id: "@soloroom",
    plan: "active",
    trial_ends_at: null,
  },
  {
    id: "v-stage",
    name_th: "เวทีขอนแก่น",
    name_en: "Stage Khon",
    slug: "stage-khon",
    description_th: "ห้องดนตรีสดถนนหน้าเมือง วงอินดี้ท้องถิ่นขึ้นเวทีเกือบทุกคืน",
    description_en: "A live room on Na Mueang. Local indie bands most nights.",
    category: "live_music",
    address: "77 ถนนหน้าเมือง",
    district: "หน้าเมือง",
    province: "Khon Kaen",
    latitude: 16.4338,
    longitude: 102.8296,
    phone: "043-004-077",
    cover: "/covers/stage.jpg",
    status: "approved",
    opening_hours: music,
    price_level: 2,
    facilities: ["live", "kitchen", "late"],
    line_id: "@stagekhon",
    plan: "active",
    trial_ends_at: null,
  },
  {
    id: "v-langmaan",
    name_th: "หลังม่าน",
    name_en: "Lang Maan",
    slug: "lang-maan",
    description_th: "ไนท์คลับห้องมืดในเมือง โต๊ะวีไอพียกพื้น รับกลุ่มใหญ่",
    description_en: "A dark-room nightclub in town. Raised VIP tables for larger groups.",
    category: "nightclub",
    address: "15 ถนนกลางเมือง",
    district: "เมืองขอนแก่น",
    province: "Khon Kaen",
    latitude: 16.4381,
    longitude: 102.8311,
    phone: "043-005-015",
    cover: "/covers/lounge.jpg",
    status: "approved",
    opening_hours: late,
    price_level: 4,
    facilities: ["vip", "parking", "late"],
    line_id: "@langmaan",
    plan: "active",
    trial_ends_at: null,
  },
  {
    id: "v-casa",
    name_th: "คาซ่าโนเต้",
    name_en: "Casa Notte",
    slug: "casa-notte",
    description_th: "ร้านอาหารเย็นใกล้ มข. พาสต้าและวงแจ๊สชุดเล็ก ปิดก่อนเที่ยงคืน",
    description_en: "An evening restaurant near KKU. Pasta and a small jazz set. Closes before midnight.",
    category: "restaurant",
    address: "90 ถนนมิตรภาพ ใกล้มหาวิทยาลัย",
    district: "มหาวิทยาลัย",
    province: "Khon Kaen",
    latitude: 16.4742,
    longitude: 102.8234,
    phone: "043-006-090",
    cover: "/covers/pub.jpg",
    status: "approved",
    opening_hours: dinner,
    price_level: 3,
    facilities: ["kitchen", "parking", "live"],
    line_id: "@casanotte",
    plan: "active",
    trial_ends_at: null,
  },
  {
    id: "v-rabiang",
    name_th: "ระเบียงไม้",
    name_en: "Rabiang Mai",
    slug: "rabiang-mai",
    description_th: "ระเบียงไม้ริมบึง สำหรับวงอะคูสติกและกลุ่มที่อยากนั่งนาน",
    description_en: "A timber deck by the lake for acoustic sets and long tables.",
    category: "entertainment",
    address: "ทางเดินบึงแก่นนคร",
    district: "บึงแก่นนคร",
    province: "Khon Kaen",
    latitude: 16.4271,
    longitude: 102.8466,
    phone: "043-007-303",
    cover: "/covers/roof.jpg",
    status: "approved",
    opening_hours: music,
    price_level: 2,
    facilities: ["outdoor", "live", "kitchen"],
    line_id: "@rabiang",
    plan: "active",
    trial_ends_at: null,
  },
  {
    id: "v-dark",
    name_th: "ห้องมืด",
    name_en: "Hong Muet",
    slug: "hong-muet",
    description_th: "บาร์ห้องแคบซอยศรีจันทร์ ระยะทดลองหมดแล้ว จึงรับคำขอจองใหม่ไม่ได้",
    description_en: "A narrow bar off Srichan. The trial has ended, so new requests are blocked.",
    category: "bar",
    address: "9 ซอยหลังศรีจันทร์",
    district: "ศรีจันทร์",
    province: "Khon Kaen",
    latitude: 16.4294,
    longitude: 102.8377,
    phone: "043-008-009",
    cover: "/covers/lounge.jpg",
    status: "approved",
    opening_hours: late,
    price_level: 2,
    facilities: ["late"],
    line_id: "@hongmuet",
    plan: "expired",
    trial_ends_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
  },
  {
    id: "v-ubar",
    name_th: "อูบาร์",
    name_en: "U-Bar Campus",
    slug: "u-bar-campus",
    description_th: "ผับใกล้มหาวิทยาลัย โต๊ะมาตรฐานหกตัว เดินจากหอได้",
    description_en: "A campus pub with six bookable tables. Walkable from the dorms.",
    category: "pub",
    address: "210 ถนนมหาวิทยาลัย",
    district: "มหาวิทยาลัย",
    province: "Khon Kaen",
    latitude: 16.4688,
    longitude: 102.8188,
    phone: "043-009-210",
    cover: "/covers/pub.jpg",
    status: "approved",
    opening_hours: late,
    price_level: 1,
    facilities: ["parking", "late", "kitchen"],
    line_id: "@ubarck",
    plan: "active",
    trial_ends_at: null,
  },
];

const DEMO_CHAT: Record<string, { facebook: string; sponsored?: number }> = {
  "v-baan-lao": { facebook: "https://www.facebook.com/baanlao.khonkaen", sponsored: 1 },
  "v-bueng": { facebook: "https://www.facebook.com/buengroof.khonkaen", sponsored: 2 },
  "v-solo": { facebook: "https://www.facebook.com/soloroom.khonkaen" },
  "v-stage": { facebook: "https://www.facebook.com/stagekhon", sponsored: 3 },
  "v-langmaan": { facebook: "https://www.facebook.com/langmaan.khonkaen" },
  "v-casa": { facebook: "https://www.facebook.com/casanotte.khonkaen" },
  "v-rabiang": { facebook: "https://www.facebook.com/rabiangmai.khonkaen" },
  "v-dark": { facebook: "https://www.facebook.com/hongmuet.khonkaen" },
  "v-ubar": { facebook: "https://www.facebook.com/ubar.campus.khonkaen" },
};

export const VENUES: Venue[] = RAW_VENUES.map((venue) => {
  const extra = DEMO_CHAT[venue.id];
  return {
    ...venue,
    cover: assetUrl(venue.cover),
    line_url: venue.line_id ? `https://line.me/R/ti/p/${venue.line_id}` : "",
    facebook_url: extra?.facebook ?? "",
    is_sponsored: extra?.sponsored != null,
    sponsored_rank: extra?.sponsored ?? null,
  };
});

const SPECS: {
  n: string;
  name: string;
  cap: number;
  type: VTable["table_type"];
  x: number;
  y: number;
  w: number;
  h: number;
  shape: VTable["shape"];
}[] = [
  { n: "1", name: "T1", cap: 4, type: "standard", x: 40, y: 48, w: 200, h: 140, shape: "rect" },
  { n: "2", name: "T2", cap: 4, type: "standard", x: 280, y: 48, w: 200, h: 140, shape: "rect" },
  { n: "3", name: "T3", cap: 4, type: "standard", x: 520, y: 48, w: 200, h: 140, shape: "rect" },
  { n: "4", name: "T4", cap: 4, type: "standard", x: 760, y: 48, w: 200, h: 140, shape: "rect" },
  { n: "5", name: "Sofa", cap: 6, type: "sofa", x: 40, y: 360, w: 420, h: 180, shape: "rect" },
  { n: "6", name: "VIP", cap: 8, type: "vip", x: 520, y: 340, w: 280, h: 220, shape: "round" },
];

export const TABLES: VTable[] = VENUES.flatMap((venue) =>
  SPECS.map((s) => ({
    id: `${venue.id}-t${s.n}`,
    venue_id: venue.id,
    floor_plan_id: `${venue.id}-plan`,
    table_number: s.n,
    name: s.name,
    capacity: s.cap,
    table_type: s.type,
    position_x: s.x,
    position_y: s.y,
    width: s.w,
    height: s.h,
    rotation: 0,
    shape: s.shape,
    is_active: true,
  })),
);

export const SEED_REVIEWS: Review[] = [
  {
    id: "rv-1",
    venue_id: "v-baan-lao",
    user_id: "demo-walkin",
    rating: 5,
    body: "โซฟาด้านในเงียบพอคุยกันได้ เพลงไม่กลบ",
    created_at: "2026-12-20T14:00:00.000Z",
    author_name: "ก้อย",
  },
  {
    id: "rv-2",
    venue_id: "v-bueng",
    user_id: "demo-customer",
    rating: 4,
    body: "ลมดีหลังสองทุ่ม รอคิวนานนิดตอนเสาร์",
    created_at: "2026-12-18T15:00:00.000Z",
    author_name: "นัฐธารัตน์",
  },
  {
    id: "rv-3",
    venue_id: "v-stage",
    user_id: "demo-walkin",
    rating: 5,
    body: "วงท้องถิ่นเล่นแน่น โต๊ะหน้าเวทีได้ยินชัด",
    created_at: "2026-12-12T16:00:00.000Z",
    author_name: "ก้อย",
  },
  {
    id: "rv-4",
    venue_id: "v-casa",
    user_id: "demo-customer",
    rating: 4,
    body: "พาสต้ามาเร็ว วงแจ๊สเริ่มประมาณหนึ่งทุ่ม",
    created_at: "2026-12-08T13:00:00.000Z",
    author_name: "นัฐธารัตน์",
  },
];

export function demoEvents(now: Date): NightEvent[] {
  const specs = [
    { id: "ev-stage", venue_id: "v-stage", title_th: "อินดี้ขอนแก่น", title_en: "Khon Kaen Indie", day: 0, hm: "21:00" },
    { id: "ev-roof", venue_id: "v-bueng", title_th: "เซสชันดาดฟ้า", title_en: "Rooftop Session", day: 1, hm: "19:00" },
    { id: "ev-casa", venue_id: "v-casa", title_th: "พาสต้าและแจ๊ส", title_en: "Pasta and Jazz", day: 2, hm: "18:30" },
    { id: "ev-baan", venue_id: "v-baan-lao", title_th: "โปรโมชันบ้านเหล้า", title_en: "Baan Lao promo", day: 0, hm: "20:00" },
  ];
  return specs.map((s) => {
    let ymd = addDaysYmd(bkkYmd(now), s.day);
    let start = atBkk(ymd, s.hm);
    if (start.getTime() < now.getTime() - 3 * 3600 * 1000) {
      ymd = addDaysYmd(ymd, 7);
      start = atBkk(ymd, s.hm);
    }
    return {
      id: s.id,
      venue_id: s.venue_id,
      title_th: s.title_th,
      title_en: s.title_en,
      start_at: start.toISOString(),
      status: "published" as const,
    };
  });
}

export function venueName(v: Venue, lang: "th" | "en"): string {
  const primary = lang === "th" ? v.name_th : v.name_en;
  const fallback = lang === "th" ? v.name_en : v.name_th;
  return primary?.trim() || fallback?.trim() || v.slug;
}

export function venueBlurb(v: Venue, lang: "th" | "en"): string {
  const primary = lang === "th" ? v.description_th : v.description_en;
  const fallback = lang === "th" ? v.description_en : v.description_th;
  return primary?.trim() || fallback?.trim() || "";
}
