import { useEffect } from "react";
import { bootNativeShell } from "@/lib/kkn/native";

/** Boots Capacitor chrome once on the client: dark status bar, splash hide, external links. */
export function NativeShell() {
  useEffect(() => {
    void bootNativeShell();
  }, []);
  return null;
}
