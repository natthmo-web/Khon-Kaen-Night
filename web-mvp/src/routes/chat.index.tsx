import { createFileRoute } from "@tanstack/react-router";
import { NightApp } from "@/components/kkn/night-app";

export const Route = createFileRoute("/chat/")({ component: NightApp });
