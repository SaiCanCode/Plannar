/**
 * Browser/PWA notifications for PLANNAR.
 *
 * Uses the Notifications API so reminders show as system pop-ups even when the
 * tab is hidden (and once installed as a PWA). There is no push server, so
 * notifications fire while the tab is open; they are re-scheduled on every load
 * from localStorage so a refresh doesn't lose pending reminders.
 *
 * Everything is opt-in: nothing fires until the user grants permission and
 * enables reminders in Settings → Notifications.
 */

export type NotificationKind = "task" | "schedule";

export interface PendingNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  at: number; // epoch ms when the notification should fire
  refId: string; // id of the task or schedule block it belongs to
}

const STORAGE_KEY = "plannar-notifications";
const ENABLED_KEY = "plannar-notifications-enabled";

function nowMs() {
  return Date.now();
}

function loadPending(): PendingNotification[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePending(list: PendingNotification[]) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // storage quota or private mode: keep running in memory only
  }
}

export class Notifications {
  private timers = new Map<string, number>();
  private pending: PendingNotification[] = [];
  private enabled = false;
  private permission: NotificationPermission =
    typeof Notification === "undefined" ? "denied" : Notification.permission;

  constructor() {
    if (typeof localStorage !== "undefined") {
      this.enabled = localStorage.getItem(ENABLED_KEY) === "1";
    }
    if (typeof Notification !== "undefined") {
      this.permission = Notification.permission;
    }
    this.reschedule();
  }

  /** Whether the user has turned reminders on in Settings. */
  isEnabled() {
    return this.enabled;
  }

  /** Whether the browser can show notifications at all. */
  isSupported() {
    return typeof Notification !== "undefined";
  }

  /** Current grant state: "default" | "granted" | "denied". */
  getPermission(): NotificationPermission {
    if (typeof Notification === "undefined") return "denied";
    return Notification.permission;
  }

  /** Ask the browser for permission and remember the choice. */
  async requestPermission(): Promise<boolean> {
    if (!this.isSupported()) return false;
    if (this.permission === "granted") {
      this.enabled = true;
      this.persistEnabled();
      this.reschedule();
      return true;
    }
    try {
      this.permission = await Notification.requestPermission();
    } catch {
      this.permission = "denied";
    }
    const granted = this.permission === "granted";
    if (granted) {
      this.enabled = true;
      this.persistEnabled();
      this.reschedule();
    }
    return granted;
  }

  enable(on: boolean) {
    this.enabled = on;
    this.persistEnabled();
    if (!on) this.clearAll();
    else this.reschedule();
  }

  private persistEnabled() {
    if (typeof localStorage === "undefined") return;
    try {
      localStorage.setItem(ENABLED_KEY, this.enabled ? "1" : "0");
    } catch {
      // ignore
    }
  }

  /** Re-create timeouts for every pending reminder that hasn't fired yet. */
  reschedule() {
    this.clearTimers();
    const pending: PendingNotification[] = [];
    const now = nowMs();
    for (const n of this.pending) {
      if (n.at <= now) {
        // already due: fire immediately (once) if we haven't already this session
        this.fire(n);
      } else {
        this.startTimer(n);
        pending.push(n);
      }
    }
    this.pending = pending;
    savePending(this.pending);
  }

  /** Call on mount so a page reload re-arms every still-future reminder. */
  mount() {
    this.pending = loadPending();
    this.permission =
      typeof Notification === "undefined" ? "denied" : Notification.permission;
    if (typeof localStorage !== "undefined") {
      this.enabled = localStorage.getItem(ENABLED_KEY) === "1";
    }
    this.reschedule();
  }

  private clearTimers() {
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }

  clearAll() {
    this.clearTimers();
    this.pending = [];
    savePending([]);
  }

  private startTimer(n: PendingNotification) {
    const delay = Math.max(0, n.at - nowMs());
    const id = window.setTimeout(() => {
      this.timers.delete(n.id);
      this.fire(n);
      this.pending = this.pending.filter((p) => p.id !== n.id);
      savePending(this.pending);
    }, delay);
    this.timers.set(n.id, id);
  }

  private fire(n: PendingNotification) {
    if (!this.isEnabled() || this.getPermission() !== "granted") return;
    try {
      new Notification(n.title, {
        body: n.body,
        icon: "/favicon.svg",
        badge: "/favicon.svg",
        tag: n.id,
      });
    } catch {
      // notifications blocked by the user at the OS level: fail quietly
    }
  }

  /**
   * Schedule a reminder. `at` is an epoch-ms timestamp. Pass `leadMinutes`
   * to subtract a lead time from a target timestamp (e.g. 10 min before a block).
   */
  schedule({
    id,
    kind,
    title,
    body,
    at,
    refId,
    leadMinutes,
  }: {
    id: string;
    kind: NotificationKind;
    title: string;
    body: string;
    at: number;
    refId: string;
    leadMinutes?: number;
  }) {
    this.cancel(id);
    const fireAt = leadMinutes != null ? at - leadMinutes * 60 * 1000 : at;
    const n: PendingNotification = { id, kind, title, body, at: fireAt, refId };
    if (fireAt <= nowMs()) {
      this.fire(n);
      return;
    }
    this.pending.push(n);
    savePending(this.pending);
    if (this.isEnabled() && this.getPermission() === "granted") {
      this.startTimer(n);
    }
  }

  /** Remove a scheduled reminder by its id. */
  cancel(id: string) {
    const t = this.timers.get(id);
    if (t) clearTimeout(t);
    this.timers.delete(id);
    const before = this.pending.length;
    this.pending = this.pending.filter((p) => p.id !== id);
    if (this.pending.length !== before) savePending(this.pending);
  }

  /** Remove every reminder tied to a task or block ref. */
  cancelForRef(kind: NotificationKind, refId: string) {
    let changed = false;
    for (const n of this.pending) {
      if (n.kind === kind && n.refId === refId) {
        this.cancel(n.id);
        changed = true;
      }
    }
    if (changed) savePending(this.pending);
  }

  /** Show a one-off notification right now. */
  async now(title: string, body = "") {
    if (!this.isSupported()) return;
    if (this.getPermission() !== "granted") {
      const ok = await this.requestPermission();
      if (!ok) return;
    }
    this.fire({ id: `instant-${nowMs()}`, kind: "task", title, body, at: nowMs(), refId: "" });
  }
}

export const notifications = new Notifications();

/** Epoch ms for "today at HH:MM" in local time. */
export function localTimeMs(hours: number, minutes = 0): number {
  const d = new Date();
  d.setHours(hours, minutes, 0, 0);
  return d.getTime();
}

/** Epoch ms for a date string (YYYY-MM-DD) at HH:MM local time. */
export function dateTimeMs(date: string, hours: number, minutes = 0): number {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(y, m - 1, d, hours, minutes, 0, 0);
  return t.getTime();
}
