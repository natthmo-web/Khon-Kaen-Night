import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { NightProvider } from "@/components/kkn/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { NativeShell } from "@/components/kkn/native-shell";
import appCss from "../styles.css?url";
import promptThai400 from "../fonts/prompt-thai-400.woff2?url";
import promptLatin400 from "../fonts/prompt-latin-400.woff2?url";
import kanitThai600 from "../fonts/kanit-thai-600.woff2?url";
import kanitLatin600 from "../fonts/kanit-latin-600.woff2?url";
import kanitThai700 from "../fonts/kanit-thai-700.woff2?url";
import kanitLatin700 from "../fonts/kanit-latin-700.woff2?url";

const fontPreloads = [promptThai400, promptLatin400, kanitThai600, kanitLatin600, kanitThai700, kanitLatin700];

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Khon Kaen Night" },
      { name: "description", content: "ค้นหาและขอจองโต๊ะร้านกลางคืนในขอนแก่น" },
      { name: "theme-color", content: "#07060d" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Khon Kaen Night" },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: `${import.meta.env.BASE_URL}favicon.svg` },
      ...fontPreloads.map((href) => ({
        rel: "preload" as const,
        href,
        as: "font" as const,
        type: "font/woff2",
        crossOrigin: "anonymous" as const,
      })),
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: `${import.meta.env.BASE_URL}manifest.webmanifest` },
      { rel: "apple-touch-icon", href: `${import.meta.env.BASE_URL}icons/icon-180.png` },
    ],
  }),
  component: () => (
    <html lang="th" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <NativeShell />
        <AuthProvider>
          <NightProvider>
            <Outlet />
          </NightProvider>
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
