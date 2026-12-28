import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/venue")({ component: VenueLayout });

function VenueLayout() {
  return <Outlet />;
}
