/**
 * Light haptic feedback via the Vibration API - a silent no-op where the
 * platform doesn't support it (iOS Safari, most desktops) so calls can be
 * sprinkled freely through the UI. Android + the Capacitor APK vibrate.
 *
 * Usage:  import { haptic } from "@/lib/haptics";
 *         haptic("success");   // named pattern
 *         haptic(18);          // raw milliseconds
 */

export type HapticKind = "tap" | "light" | "heavy" | "success" | "error";

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 10,
  light: 8,
  heavy: 24,
  success: [10, 40, 16],
  error: [28, 50, 28],
};

export function haptic(pattern: HapticKind | number = "tap") {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  try {
    const value = typeof pattern === "number" ? pattern : PATTERNS[pattern];
    navigator.vibrate(value);
  } catch {
    // Vibration can throw in some webviews - never break the UI over it.
  }
}
