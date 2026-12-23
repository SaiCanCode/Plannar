import { useEffect, useState } from "react";

/**
 * Device / viewport detection for PLANNAR.
 *
 * Every responsive decision (FAB vs side rail, etc.) asks these helpers first
 * instead of assuming — so a phone renders phone UI, a tablet or laptop renders
 * desktop UI, and resizing re-evaluates live via real media queries.
 *
 * Breakpoints mirror Tailwind's defaults:
 *   phone   -> up to 767px   (below `md`)
 *   tablet  -> 768–1023px    (`md` to below `lg`)
 *   desktop -> 1024px and up (`lg` and above)
 */

export type DeviceKind = "phone" | "tablet" | "desktop";

export const PHONE_QUERY = "(max-width: 767px)";
export const TABLET_QUERY = "(min-width: 768px) and (max-width: 1023px)";
export const DESKTOP_QUERY = "(min-width: 1024px)";

/** One-off check — for reactive UI prefer the hooks below. */
export function deviceKind(width: number | null = typeof window === "undefined" ? null : window.innerWidth): DeviceKind {
  if (width == null) return "desktop"; // SSR / non-browser default
  if (width <= 767) return "phone";
  if (width <= 1023) return "tablet";
  return "desktop";
}

/** Subscribes to a CSS media query and re-renders when it flips. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(query);
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    setMatches(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}

/** True only when the viewport is phone-sized (below 768px). */
export function useIsPhone(): boolean {
  return useMediaQuery(PHONE_QUERY);
}

/** True on tablets and desktops (768px and up) — the side rail's territory. */
export function useIsDesktopLike(): boolean {
  return !useIsPhone();
}

/** Reactive device kind: "phone" | "tablet" | "desktop". */
export function useDeviceKind(): DeviceKind {
  const isPhone = useMediaQuery(PHONE_QUERY);
  const isTablet = useMediaQuery(TABLET_QUERY);
  if (isPhone) return "phone";
  if (isTablet) return "tablet";
  return "desktop";
}
