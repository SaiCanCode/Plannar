/**
 * PLANNAR PWA plumbing.
 *
 * - Service worker registration: production builds only (never the dev server),
 *   and only over a secure context (HTTPS or localhost) — browsers refuse SWs
 *   on plain-HTTP LAN URLs, so we skip quietly instead of throwing errors.
 * - Install prompt: captures `beforeinstallprompt` so Settings can offer a
 *   one-tap "Install PLANNAR" button, with iOS fallback instructions handled
 *   in the UI.
 */

import { Capacitor } from "@capacitor/core";

export function registerServiceWorker(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (Capacitor.isNativePlatform()) return; // native shell already bundles dist/
  if (!import.meta.env.PROD) return; // dev server stays untouched
  if (!window.isSecureContext) return; // needs HTTPS or localhost

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch(() => {
        // Offline support is a bonus — never block the app on registration.
      });
  });
}

/* ------------------------------------------------------------------ */
/* Install prompt                                                     */
/* ------------------------------------------------------------------ */

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<(available: boolean) => void>();

/** True when the app is already running as an installed PWA (or native Capacitor app). */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  if (Capacitor.isNativePlatform()) return true;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return window.matchMedia("(display-mode: standalone)").matches || iosStandalone;
}

export function canPromptInstall(): boolean {
  return deferredPrompt != null;
}

/** Subscribe to install availability; fires immediately with the current state. */
export function subscribeInstallAvailability(cb: (available: boolean) => void): () => void {
  listeners.add(cb);
  cb(canPromptInstall());
  return () => {
    listeners.delete(cb);
  };
}

export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  if (!deferredPrompt) return "unavailable";
  const event = deferredPrompt;
  deferredPrompt = null;
  listeners.forEach((cb) => cb(false));
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    return outcome;
  } catch {
    return "unavailable";
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    listeners.forEach((cb) => cb(true));
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    listeners.forEach((cb) => cb(false));
  });
}
