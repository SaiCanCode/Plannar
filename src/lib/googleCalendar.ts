/**
 * Google Calendar integration for PLANNAR.
 *
 * Connects a Google account through the `google-calendar` Supabase Edge
 * Function (OAuth 2.0 code flow, same-tab callback route). Once connected you
 * can:
 *  - pull Google Calendar events into your Plannar schedule
 *  - push Plannar schedule blocks to Google Calendar
 *
 * No credentials are shipped. Set `VITE_GOOGLE_CALENDAR_CLIENT_ID` to your
 * Google Cloud Console OAuth client ID (web application, authorized redirect
 * URI = <origin>/__google-calendar-callback). Until then, the connect card
 * shows setup instructions instead of a real sign-in button.
 *
 * Authorization uses the OAuth code flow: the browser is sent to Google with a
 * one-time CSRF `state`, Google answers on /__google-calendar-callback with
 * ?code=...&state=..., and the Edge Function exchanges the code for tokens,
 * keeping them server-side in the `google_calendar_connections` table and
 * refreshing them when they expire. The browser never holds a Google token;
 * every calendar call below is proxied through the Edge Function. Only the
 * event-id <-> block-id maps stay in localStorage.
 */

import { supabase, supabaseUrl } from "@/supabase";

const FUNCTION_URL = `${supabaseUrl}/functions/v1/google-calendar`;
const MAP_KEY = "plannar-gcal-map"; // { [googleEventId]: { plannarId, title, start, end } }
const REVERSE_KEY = "plannar-gcal-reverse"; // { [plannarId]: googleEventId }
const STATE_KEY = "plannar-gcal-state"; // one-time CSRF state for the OAuth round trip
// Legacy key from the old implicit-flow build; clearToken() still scrubs it.
const LEGACY_TOKEN_KEY = "plannar-gcal-token";

const clientId =
  typeof import.meta !== "undefined" && import.meta.env
    ? (import.meta.env.VITE_GOOGLE_CALENDAR_CLIENT_ID as string | undefined)
    : undefined;
const redirectUri =
  typeof location !== "undefined" && location.origin
    ? `${location.origin}/__google-calendar-callback`
    : "http://localhost:5173/__google-calendar-callback";
const scope = "https://www.googleapis.com/auth/calendar.events";

export function googleCalendarConfigured() {
  return Boolean(clientId) && clientId !== "YOUR_GOOGLE_CLIENT_ID";
}

function randomState(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Very old webviews: crypto isn't guaranteed, fall back to Math.random.
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
}

export function authUrl() {
  // Code flow: Google answers with ?code=...&state=... and the Edge Function
  // exchanges the code for tokens (which it keeps server-side). `state` is
  // stashed here so the callback route can verify the round trip wasn't forged.
  const state = randomState();
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify({ state, at: Date.now() }));
  } catch {
    // Storage unavailable: verification will then fail closed, which is safe.
  }
  const params = new URLSearchParams({
    client_id: clientId ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    scope,
    state,
    access_type: "offline",
    prompt: "consent",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function callbackPath() {
  return "/__google-calendar-callback";
}

/** Read-and-clear the stashed state. Stale entries older than 10 minutes expire. */
export function consumeAuthState(): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STATE_KEY);
    localStorage.removeItem(STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: string; at?: number };
    if (!parsed.state || typeof parsed.at !== "number") return null;
    if (Date.now() - parsed.at > 10 * 60 * 1000) return null;
    return parsed.state;
  } catch {
    return null;
  }
}

/** Scrub every Google-related localStorage key (legacy token, maps, state). */
export function clearToken() {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem(MAP_KEY);
    localStorage.removeItem(REVERSE_KEY);
    localStorage.removeItem(STATE_KEY);
  } catch {
    // ignore
  }
}

/* ---------------------------------------------------------------- */
/* Edge Function plumbing                                           */
/* ---------------------------------------------------------------- */

function describeFunctionError(status: number, body: { error?: unknown } | null): string {
  const raw = body?.error;
  if (typeof raw === "string") {
    if (raw === "not_connected") {
      return "Google Calendar isn't connected yet. Press Connect Google Calendar first.";
    }
    if (raw === "unauthorized") {
      return "Your PLANNAR session expired. Sign in again, then try again.";
    }
    return raw;
  }
  if (raw && typeof raw === "object") {
    const err = raw as { error?: unknown; message?: unknown; error_description?: unknown };
    if (typeof err.error_description === "string" && err.error_description) {
      return err.error_description;
    }
    if (typeof err.message === "string" && err.message) return err.message;
    if (typeof err.error === "string" && err.error) return err.error;
  }
  if (status === 401) {
    return "Your PLANNAR session expired. Sign in again, then try again.";
  }
  return `Google Calendar service error (${status}). Try again.`;
}

async function callFunction<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    throw new Error("Sign in to PLANNAR first, then connect Google Calendar.");
  }
  const res = await fetch(FUNCTION_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, ...payload }),
  });
  const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
  if (!res.ok) {
    throw new Error(describeFunctionError(res.status, body));
  }
  return (body ?? {}) as T;
}

/** Ask the Edge Function whether this user has a live Google connection. */
export async function checkConnection(): Promise<boolean> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return false;
    const body = await callFunction<{ connected?: boolean }>("status");
    return Boolean(body.connected);
  } catch {
    return false;
  }
}

/**
 * Revoke the grant at Google and drop the stored tokens. Also scrubs the
 * legacy localStorage keys so a stale connect state can't linger.
 */
export async function disconnectGoogle(): Promise<{ ok: boolean; error?: string }> {
  try {
    await callFunction("disconnect");
    clearToken();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/* ---------------------------------------------------------------- */
/* Google Calendar API through the Edge Function                    */
/* ---------------------------------------------------------------- */

export type GCalEvent = {
  id: string;
  summary?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  status?: string;
};

function timeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

export async function listEvents(timeMin: string, timeMax: string): Promise<GCalEvent[]> {
  const body = await callFunction<{ events?: GCalEvent[] }>("list", { timeMin, timeMax });
  return body.events ?? [];
}

export async function insertEvent(event: {
  summary: string;
  start: string; // ISO
  end: string; // ISO
}): Promise<{ id: string }> {
  const body = await callFunction<{ eventId?: string }>("insert", {
    summary: event.summary,
    start: event.start,
    end: event.end,
    timeZone: timeZone(),
  });
  if (!body.eventId) throw new Error("Google didn't return an event id.");
  return { id: body.eventId };
}

export async function updateEvent(
  eventId: string,
  event: { summary?: string; start?: string; end?: string }
): Promise<void> {
  await callFunction("update", {
    googleEventId: eventId,
    summary: event.summary,
    start: event.start,
    end: event.end,
    timeZone: timeZone(),
  });
}

export async function deleteEvent(eventId: string): Promise<void> {
  await callFunction("delete", { googleEventId: eventId });
}

/* ---------------------------------------------------------------- */
/* Local mapping of Google events <-> Plannar schedule blocks       */
/* ---------------------------------------------------------------- */

type EventMap = Record<string, { plannarId: string; title: string; start: string; end: string }>;

function loadMap(): EventMap {
  try {
    return JSON.parse(localStorage.getItem(MAP_KEY) ?? "{}");
  } catch {
    return {};
  }
}
function saveMap(m: EventMap) {
  try {
    localStorage.setItem(MAP_KEY, JSON.stringify(m));
  } catch {
    // ignore
  }
}
function loadReverse(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(REVERSE_KEY) ?? "{}");
  } catch {
    return {};
  }
}
function saveReverse(m: Record<string, string>) {
  try {
    localStorage.setItem(REVERSE_KEY, JSON.stringify(m));
  } catch {
    // ignore
  }
}

export function googleEventForPlannarId(plannarId: string): string | null {
  return loadReverse()[plannarId] ?? null;
}

export function plannarIdForGoogleEvent(googleId: string): string | null {
  return loadMap()[googleId]?.plannarId ?? null;
}

/** Import Google Calendar events in [timeMin, timeMax] that aren't already in Plannar. */
export async function importEvents(timeMin: string, timeMax: string): Promise<{
  imported: number;
  skipped: number;
}> {
  const events = await listEvents(timeMin, timeMax);
  const map = loadMap();
  const reverse = loadReverse();
  let imported = 0;
  let skipped = 0;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in to PLANNAR first, then connect Google Calendar.");

  for (const ev of events) {
    if (map[ev.id]) {
      skipped++;
      continue;
    }
    const start = ev.start.dateTime ?? ev.start.date;
    const end = ev.end.dateTime ?? ev.end.date;
    if (!start || !end) {
      skipped++;
      continue;
    }
    // All-day events in Google use date-only; skip them (they don't map cleanly to time blocks).
    if (!ev.start.dateTime || !ev.end.dateTime) {
      skipped++;
      continue;
    }
    const { data, error } = await supabase
      .from("schedule_blocks")
      .insert({
        title: ev.summary || "(no title)",
        start,
        end,
        color: "accent",
        all_day: false,
        user_id: user.id,
      })
      .select()
      .single();
    if (error || !data) {
      console.error("Failed to import Google Calendar event:", error?.message);
      skipped++;
      continue;
    }
    map[ev.id] = { plannarId: data.id, title: ev.summary || "(no title)", start, end };
    reverse[data.id] = ev.id;
    imported++;
  }

  saveMap(map);
  saveReverse(reverse);
  return { imported, skipped };
}

/** Push a Plannar schedule block to Google Calendar (create or update). */
export async function pushBlock(block: {
  id: string;
  title: string;
  start: string;
  end: string;
}): Promise<{ ok: boolean; googleEventId?: string; error?: string }> {
  const existing = googleEventForPlannarId(block.id);
  try {
    if (existing) {
      await updateEvent(existing, {
        summary: block.title,
        start: block.start,
        end: block.end,
      });
      return { ok: true, googleEventId: existing };
    }
    const created = await insertEvent({
      summary: block.title,
      start: block.start,
      end: block.end,
    });
    const googleId = created.id;
    const map = loadMap();
    const reverse = loadReverse();
    map[googleId] = {
      plannarId: block.id,
      title: block.title,
      start: block.start,
      end: block.end,
    };
    reverse[block.id] = googleId;
    saveMap(map);
    saveReverse(reverse);
    return { ok: true, googleEventId: googleId };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Remove the Google Calendar event tied to a Plannar block. */
export async function unpullBlock(plannarId: string): Promise<{ ok: boolean; error?: string }> {
  const googleId = googleEventForPlannarId(plannarId);
  if (!googleId) return { ok: true };
  try {
    await deleteEvent(googleId);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
  const map = loadMap();
  const reverse = loadReverse();
  delete map[googleId];
  delete reverse[plannarId];
  saveMap(map);
  saveReverse(reverse);
  return { ok: true };
}
