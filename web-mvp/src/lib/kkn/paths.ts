import type { Venue } from "./types";

export type AppView =
  | { name: "discover" }
  | { name: "venue"; id: string }
  | { name: "bookings" }
  | { name: "inbox" }
  | { name: "thread"; venueId: string; customerId: string }
  | { name: "alerts" }
  | { name: "profile" };

export function pathForView(view: AppView, venues: Venue[]): string {
  if (view.name === "venue") {
    const venue = venues.find((row) => row.id === view.id);
    return `/v/${venue?.slug || view.id}`;
  }
  if (view.name === "thread") return `/chat/${view.venueId}`;
  if (view.name === "inbox") return "/chat";
  if (view.name === "discover") return "/";
  return `/${view.name}`;
}

export function viewFromPath(pathname: string, venues: Venue[], selfId: string): AppView | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/" || path === "") return { name: "discover" };
  if (path === "/bookings") return { name: "bookings" };
  if (path === "/alerts") return { name: "alerts" };
  if (path === "/profile") return { name: "profile" };
  if (path === "/chat") return { name: "inbox" };
  const chat = path.match(/^\/chat\/([^/]+)$/);
  if (chat) return { name: "thread", venueId: decodeURIComponent(chat[1]), customerId: selfId };
  const venue = path.match(/^\/v\/([^/]+)$/);
  if (venue) {
    const key = decodeURIComponent(venue[1]);
    const found = venues.find((row) => row.slug === key || row.id === key);
    return { name: "venue", id: found?.id ?? key };
  }
  return null;
}

export function venueShareUrl(venue: Venue): string {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}${base}/v/${venue.slug || venue.id}`;
}
