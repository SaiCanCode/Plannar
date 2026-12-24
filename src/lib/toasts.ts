/**
 * Tiny in-app toast system - visible on every platform (browser, PWA, APK),
 * unlike browser Notifications which need permission and are unreliable in
 * the Android WebView. PLANNAR toasts on every important action: theme
 * changes, sign in/out, tasks, habits, blocks, savings, calendar, ...
 *
 * Usage:  import { toast, successToast, errorToast } from "@/lib/toasts";
 */

export type ToastKind = "success" | "info" | "error";

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

let items: ToastItem[] = [];
let seq = 0;
const listeners = new Set<(current: ToastItem[]) => void>();
const timers = new Map<number, number>();
const MAX_VISIBLE = 3;
const DURATION_MS = 3400;

function emit() {
  const snapshot = [...items];
  listeners.forEach((listener) => listener(snapshot));
}

/** Subscribe to the live toast list. Returns an unsubscribe function. */
export function subscribeToasts(listener: (current: ToastItem[]) => void): () => void {
  listeners.add(listener);
  listener([...items]);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissToast(id: number) {
  const timer = timers.get(id);
  if (timer) {
    window.clearTimeout(timer);
    timers.delete(id);
  }
  const before = items.length;
  items = items.filter((t) => t.id !== id);
  if (items.length !== before) emit();
}

/** Show a toast. Kind picks the icon and tint. Tapping a toast dismisses it. */
export function toast(message: string, kind: ToastKind = "info") {
  const clean = message.trim();
  if (!clean) return;
  const id = ++seq;
  items = [...items, { id, kind, message: clean }].slice(-MAX_VISIBLE);
  emit();
  timers.set(
    id,
    window.setTimeout(() => dismissToast(id), DURATION_MS)
  );
}

export function successToast(message: string) {
  toast(message, "success");
}

export function errorToast(message: string) {
  toast(message, "error");
}
