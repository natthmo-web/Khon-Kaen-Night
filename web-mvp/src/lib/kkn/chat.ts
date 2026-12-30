import type { Venue } from "./types";
import { venueName } from "./catalog";
import { formatWhen } from "./time";

export function bookingChatSummary(input: {
  venue: Venue;
  lang: "th" | "en";
  startsAt?: Date | string | null;
  endsAt?: Date | string | null;
  tableName?: string | null;
  guests?: number | null;
  reference?: string | null;
  customerName?: string | null;
}): string {
  const name = venueName(input.venue, "th");
  const when = input.startsAt ? formatWhen(typeof input.startsAt === "string" ? input.startsAt : input.startsAt.toISOString(), "th") : "";
  const lines = [
    "ขอจองโต๊ะผ่าน Khon Kaen Night",
    `ร้าน: ${name}`,
    when ? `เวลา: ${when}` : "",
    input.tableName ? `โต๊ะ: ${input.tableName}` : "",
    input.guests ? `จำนวนแขก: ${input.guests} คน` : "",
    input.customerName ? `ชื่อผู้จอง: ${input.customerName}` : "",
    input.reference ? `รหัส: ${input.reference}` : "",
  ];
  return lines.filter(Boolean).join("\n");
}

function lineIdOf(venue: Venue): string | null {
  const raw = venue.line_id.trim();
  if (raw) return raw.startsWith("@") ? raw : `@${raw}`;
  const fromUrl = venue.line_url.match(/line\.me\/R\/(?:ti\/p|oaMessage)\/(@?[^/?#]+)/i);
  if (!fromUrl) return null;
  const id = fromUrl[1];
  return id.startsWith("@") || id.startsWith("~") ? id : `@${id}`;
}

export function lineChatUrl(venue: Venue, text: string): string {
  const id = lineIdOf(venue);
  if (id) {
    return `https://line.me/R/oaMessage/${encodeURIComponent(id)}/?${new URLSearchParams({ text }).toString()}`;
  }
  if (venue.line_url.trim()) return venue.line_url.trim();
  return `https://line.me/R/oaMessage/${encodeURIComponent("@khonkaennight")}/?${new URLSearchParams({ text }).toString()}`;
}

export function messengerChatUrl(venue: Venue, text: string): string {
  const facebook = venue.facebook_url.trim();
  let page = "khonkaennight";
  if (facebook) {
    try {
      const url = new URL(facebook);
      const last = url.pathname.split("/").filter(Boolean).pop();
      if (last) page = last;
    } catch {
      page = facebook.replace(/^@/, "");
    }
  }
  return `https://m.me/${encodeURIComponent(page)}?${new URLSearchParams({ text }).toString()}`;
}
