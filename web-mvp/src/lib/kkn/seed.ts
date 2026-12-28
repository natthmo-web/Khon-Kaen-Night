import { SEED_REVIEWS } from "./catalog";
import { addDaysYmd, atBkk, bkkYmd } from "./time";
import type { Booking, ChatMsg, DemoDB, Notice } from "./types";
import { DEMO_CUSTOMER_ID, DEMO_STAFF_ID, DEMO_WALKIN_ID } from "./ids";

export function makeSeed(now: Date): DemoDB {
  const today = bkkYmd(now);
  let walkYmd = today;
  let walkStart = atBkk(walkYmd, "21:00");
  if (walkStart.getTime() < now.getTime() + 90 * 60 * 1000) {
    walkYmd = addDaysYmd(today, 1);
    walkStart = atBkk(walkYmd, "21:00");
  }
  const walkEnd = new Date(walkStart.getTime() + 2 * 3600 * 1000);
  const tomorrow = addDaysYmd(today, 1);
  const confStart = atBkk(tomorrow, "20:00");
  const confEnd = new Date(confStart.getTime() + 2 * 3600 * 1000);
  const pastYmd = addDaysYmd(today, -4);
  const pastStart = atBkk(pastYmd, "20:00");
  const pastEnd = new Date(pastStart.getTime() + 2 * 3600 * 1000);

  const walkin: Booking = {
    id: "bk-walkin",
    booking_reference: "KKN-WALK1001",
    customer_id: DEMO_WALKIN_ID,
    venue_id: "v-baan-lao",
    table_id: "v-baan-lao-t6",
    booking_date: bkkYmd(walkStart),
    starts_at: walkStart.toISOString(),
    ends_at: walkEnd.toISOString(),
    guest_count: 5,
    customer_name: "ก้อย วงศ์สุข",
    customer_phone: "0891112233",
    customer_note: "วันเกิดเพื่อน ขอโซนด้านใน",
    status: "pending",
    venue_note: null,
    rejection_reason: null,
    hold_expires_at: new Date(now.getTime() + 40 * 60 * 1000).toISOString(),
    created_at: new Date(now.getTime() - 20 * 60 * 1000).toISOString(),
  };
  const confirmed: Booking = {
    id: "bk-confirmed",
    booking_reference: "KKN-SOLO2002",
    customer_id: DEMO_CUSTOMER_ID,
    venue_id: "v-solo",
    table_id: "v-solo-t2",
    booking_date: bkkYmd(confStart),
    starts_at: confStart.toISOString(),
    ends_at: confEnd.toISOString(),
    guest_count: 3,
    customer_name: "นัฐธารัตน์ ดีเอ็นจี",
    customer_phone: "0812345678",
    customer_note: null,
    status: "confirmed",
    venue_note: "จองในชื่อนี้ที่ประตู",
    rejection_reason: null,
    hold_expires_at: null,
    created_at: new Date(now.getTime() - 26 * 3600 * 1000).toISOString(),
  };
  const done: Booking = {
    id: "bk-done",
    booking_reference: "KKN-ROOF3003",
    customer_id: DEMO_CUSTOMER_ID,
    venue_id: "v-bueng",
    table_id: "v-bueng-t1",
    booking_date: bkkYmd(pastStart),
    starts_at: pastStart.toISOString(),
    ends_at: pastEnd.toISOString(),
    guest_count: 2,
    customer_name: "นัฐธารัตน์ ดีเอ็นจี",
    customer_phone: "0812345678",
    customer_note: null,
    status: "completed",
    venue_note: null,
    rejection_reason: null,
    hold_expires_at: null,
    created_at: new Date(pastStart.getTime() - 3600 * 1000).toISOString(),
  };

  const notices: Notice[] = [
    {
      id: "nt-staff-walk",
      user_id: DEMO_STAFF_ID,
      title: "notif.booking_requested.title",
      body: "notif.booking_requested.body",
      type: "booking_requested",
      related_booking_id: walkin.id,
      is_read: false,
      created_at: walkin.created_at,
    },
    {
      id: "nt-cust-conf",
      user_id: DEMO_CUSTOMER_ID,
      title: "notif.booking_confirmed.title",
      body: "notif.booking_confirmed.body",
      type: "booking_confirmed",
      related_booking_id: confirmed.id,
      is_read: false,
      created_at: confirmed.created_at,
    },
  ];

  const messages: ChatMsg[] = [
    {
      id: "msg-seed-1",
      venue_id: "v-solo",
      user_id: "demo-solo-staff",
      sender_role: "venue",
      body: "ยืนยันโต๊ะ T2 แล้ว แจ้งชื่อที่ประตูได้เลย",
      created_at: new Date(now.getTime() - 25 * 3600 * 1000).toISOString(),
      customer_id: DEMO_CUSTOMER_ID,
    },
  ];

  return {
    bookings: [walkin, confirmed, done],
    notices,
    messages,
    favorites: [{ user_id: DEMO_CUSTOMER_ID, venue_id: "v-stage" }],
    reviews: SEED_REVIEWS,
  };
}
