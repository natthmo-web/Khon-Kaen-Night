import { createFileRoute } from "@tanstack/react-router";
import { VenueDashboard } from "@/components/kkn/venue-dashboard";

export const Route = createFileRoute("/venue/")({ component: VenueHome });

function VenueHome() {
  return <VenueDashboard />;
}
