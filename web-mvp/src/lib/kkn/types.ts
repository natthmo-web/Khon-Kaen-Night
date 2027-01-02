export type Lang = "th" | "en";
export type ViewAs = "customer" | "staff";

export type Category =
  | "pub"
  | "bar"
  | "nightclub"
  | "lounge"
  | "live_music"
  | "restaurant"
  | "entertainment";

export type TableType = "standard" | "vip" | "sofa" | "private_room" | "outdoor";
export type TableShape = "rect" | "round" | "oval";
export type BookingStatus =
  | "pending"
  | "confirmed"
  | "rejected"
  | "cancelled"
  | "expired"
  | "completed"
  | "seated"
  | "no_show";

export type DayKey = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
export type Hours = Partial<Record<DayKey, { open: string; close: string }[]>>;

export type Venue = {
  id: string;
  name_th: string;
  name_en: string;
  slug: string;
  description_th: string;
  description_en: string;
  category: Category;
  address: string;
  district: string;
  province: string;
  latitude: number;
  longitude: number;
  phone: string;
  cover: string;
  status: "approved" | "pending_review" | "draft" | "rejected" | "suspended";
  opening_hours: Hours;
  price_level: 1 | 2 | 3 | 4;
  facilities: string[];
  line_id: string;
  line_url: string;
  facebook_url: string;
  is_sponsored: boolean;
  sponsored_rank: number | null;
  plan: "trial" | "active" | "expired";
  trial_ends_at: string | null;
  min_spend_thb?: number | null;
  dress_code_th?: string | null;
  dress_code_en?: string | null;
  vibe_th?: string | null;
  vibe_en?: string | null;
};

export type VTable = {
  id: string;
  venue_id: string;
  floor_plan_id: string;
  table_number: string;
  name: string;
  capacity: number;
  table_type: TableType;
  position_x: number;
  position_y: number;
  width: number;
  height: number;
  rotation: number;
  shape: TableShape;
  is_active: boolean;
};

export type Booking = {
  id: string;
  booking_reference: string;
  customer_id: string;
  venue_id: string;
  table_id: string;
  booking_date: string;
  starts_at: string;
  ends_at: string;
  guest_count: number;
  customer_name: string;
  customer_phone: string;
  customer_note: string | null;
  status: BookingStatus;
  venue_note: string | null;
  rejection_reason: string | null;
  hold_expires_at: string | null;
  created_at: string;
};

export type Notice = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  related_booking_id: string | null;
  is_read: boolean;
  created_at: string;
};

export type ChatMsg = {
  id: string;
  venue_id: string;
  user_id: string;
  sender_role: "customer" | "venue";
  body: string;
  created_at: string;
  customer_id: string;
};

export type Review = {
  id: string;
  venue_id: string;
  user_id: string;
  rating: number;
  body: string;
  created_at: string;
  author_name: string;
};

export type Member = {
  venue_id: string;
  user_id: string;
  role: "owner" | "manager" | "staff";
};

export type Contact = { full_name: string; phone: string };

export type NightEvent = {
  id: string;
  venue_id: string;
  title_th: string;
  title_en: string;
  start_at: string;
  status?: "draft" | "published" | "cancelled" | "completed";
  description_th?: string;
  description_en?: string;
};

export type LoginSide = "customer" | "venue";
export type DemoPersona = "guest" | "customer" | "staff";

export type DemoDB = {
  bookings: Booking[];
  notices: Notice[];
  messages: ChatMsg[];
  favorites: { user_id: string; venue_id: string }[];
  reviews: Review[];
};
