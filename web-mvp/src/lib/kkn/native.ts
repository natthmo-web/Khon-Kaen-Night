import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

let openWindow: typeof window.open | null = null;

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

function nativeOpen(): typeof window.open {
  return openWindow ?? window.open.bind(window);
}

function isExternalHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw, window.location.href);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    return url.origin !== window.location.origin;
  } catch {
    return false;
  }
}

/** Open LINE, Facebook, Maps, and other http(s) links in the OS browser or matching app. */
export async function openExternalUrl(raw: string): Promise<void> {
  const url = new URL(raw, window.location.href).toString();
  if (!isNativeApp()) {
    nativeOpen()(url, "_blank", "noopener,noreferrer");
    return;
  }
  // `_system` hands the URL to Safari/Chrome or the LINE/Maps/Facebook app.
  try {
    nativeOpen()(url, "_system");
    return;
  } catch {
    /* fall through to the in-app browser plugin */
  }
  try {
    await Browser.open({ url, presentationStyle: "fullscreen" });
  } catch {
    /* last resort: stay in the WebView rather than crash */
  }
}

function interceptExternalClicks(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const anchor = target.closest("a");
  if (!anchor) return;
  const href = anchor.getAttribute("href");
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
  if (!isExternalHttpUrl(anchor.href)) return;
  event.preventDefault();
  void openExternalUrl(anchor.href);
}

function patchWindowOpen(): void {
  openWindow = window.open.bind(window);
  window.open = ((url?: string | URL, target?: string, features?: string) => {
    const href = url == null ? "" : String(url);
    if (href && isExternalHttpUrl(href)) {
      void openExternalUrl(href);
      return null;
    }
    return nativeOpen()(url as string, target, features);
  }) as typeof window.open;
}

export async function bootNativeShell(): Promise<void> {
  if (!isNativeApp() || typeof window === "undefined") return;

  document.documentElement.classList.add("native-app");
  document.addEventListener("click", interceptExternalClicks, true);
  patchWindowOpen();

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: "#000000" });
    await StatusBar.setOverlaysWebView({ overlay: true });
  } catch {
    /* Android 15+ ignores status-bar background; CSS safe-area still applies. */
  }

  try {
    await SplashScreen.hide();
  } catch {
    /* splash plugin is native-only */
  }
}
