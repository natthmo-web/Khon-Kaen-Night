import { createFileRoute } from "@tanstack/react-router";
import { LoginScreen } from "@/components/kkn/login-screen";

export const Route = createFileRoute("/venue/login")({ component: VenueLogin });

function VenueLogin() {
  return <LoginScreen side="venue" />;
}
