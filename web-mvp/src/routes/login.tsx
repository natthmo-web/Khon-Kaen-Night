import { createFileRoute } from "@tanstack/react-router";
import { LoginScreen } from "@/components/kkn/login-screen";

export const Route = createFileRoute("/login")({ component: CustomerLogin });

function CustomerLogin() {
  return <LoginScreen side="customer" />;
}
