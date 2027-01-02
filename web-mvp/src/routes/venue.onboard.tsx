import { createFileRoute } from "@tanstack/react-router";
import { VenueOnboard } from "@/components/kkn/venue-onboard";

export const Route = createFileRoute("/venue/onboard")({ component: VenueOnboard });
