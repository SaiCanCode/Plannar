/**
 * Google Calendar integration for PLANNAR.
 *
 * Connects a Google account via the Calendar API (OAuth 2.0, same-tab callback
 * route so nothing extra needs to be bundled). Once connected you can:
 *  - pull Google Calendar events into your Plannar schedule
 *  - push Plannar schedule blocks to Google Calendar
 *
 * No credentials are shipped. Set `VITE_GOOGLE_CALENDAR_CLIENT_ID` to your
 * Google Cloud Console OAuth client ID (web application, authorized redirect
 * URI = <origin>/__google-calendar-callback). Until then, the connect card
 * shows setup instructions instead of a real sign-in button.
 *
 * The access token lives in this browser's localStorage (the same place
 * PLANNAR already keeps its Supabase session). It is never sent anywhere
 * except googleapis.com.
 */

const API = "https://www.googleapis.com/calendar/v3";
const TOKEN_KEY = "plannar-gcal-token";
const MAP_KEY = "plannar-gcal-map"; // { [googleEventId]: { plannarId, title, start, end } }
const REVERSE_KEY = "plannar-gcal-reverse"; // { [plannarId]: googleEventId }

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

export function authUrl() {
  const params = new URLSearchParams({
    client_id: clientId ?? "",
    redirect_uri: redirectUri,
    response_type: "token",
    scope,
    access_type: "offline",
    prompt: "consent",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function callbackPath() {
  return "/__google-calendar-callback";
}

/** Call this from the /__google-calendar-callback route to capture the token. */
export function captureCallbackToken(): { accessToken: string | null; expiresIn: number | null } {
  if (typeof location === "undefined") return { accessToken: null, expiresIn: null };
  const hash = location.hash.slice(1);
  const params = new URLSearchParams(hash);
  const accessToken = params.get("access_token") || null;
  const expiresIn = params.get("expires_in") ? Number(params.get("expires_in")) : null;
  if (accessToken) {
    const record = { accessToken, acquiredAt: Date.now(), expiresIn };
    try {
      localStorage.setItem(TOKEN_KEY, JSON.stringify(record));
    } catch {
      // ignore
    }
    // clean the hash so the URL is tidy
    try {
      history.replaceState(null, document.title, location.pathname);
    } catch {
      // ignore
    }
  }
  return { accessToken, expiresIn };
}

export function getToken() {
  if (typeof localStorage === "undefined") return null;
  try {
    const record = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? "null");
    if (!record || !record.accessToken) return null;
    if (record.expiresIn && record.acquiredAt && Date.now() - record.acquiredAt > record.expiresIn * 1000) {
      return null; // expired
    }
    return record.accessToken;
  } catch {
    return null;
  }
}

export function clearToken() {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(MAP_KEY);
    localStorage.removeItem(REVERSE_KEY);
  } catch {
    // ignore
  }
}

export function isConnected() {
  return Boolean(getToken());
}

type GCalEvent = {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  status?: string;
};

async function gcal(path: string, init?: RequestInit) {
  const token = getToken();
  if (!token) throw new Error("Not connected to Google Calendar.");
  const url = new URL(`${API}${path}`);
  url.searchParams.set("access_token", token);
  const res = await fetch(url.toString(), init);
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) clearToken();
    throw new Error(`Google Calendar API error ${res.status}`);
  }
  return res.json();
}

export async function listEvents(
  timeMin: string,
  timeMax: string,
  calendarId = "primary"
): Promise<GCalEvent[]> {
  const data = await gcal(
    `/calendars/${encodeURIComponent(calendarId)}/events` +
      `?timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}` +
      `&singleEvents=true&orderBy=startTime&maxResults=2500`
  );
  return (data.items ?? []).filter((e: GCalEvent) => e.status !== "cancelled");
}

export async function insertEvent(event: {
  summary: string;
  description?: string;
  start: string; // ISO
  end: string; // ISO
}) {
  return gcal("/calendars/primary/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      summary: event.summary,
      description: event.description,
      start: { dateTime: event.start, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      end: { dateTime: event.end, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
    }),
  });
}

export async function updateEvent(
  eventId: string,
  event: { summary?: string; description?: string; start?: string; end?: string }
) {
  return gcal(`/calendars/primary/events/${encodeURIComponent(eventId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(event.summary !== undefined && { summary: event.summary }),
      ...(event.description !== undefined && { description: event.description }),
      ...(event.start &&
        event.end && {
          start: { dateTime: event.start, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
          end: { dateTime: event.end, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
        }),
    }),
  });
}

export async function deleteEvent(eventId: string) {
  return gcal(`/calendars/primary/events/${encodeURIComponent(eventId)}`, { method: "DELETE" });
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
    const { supabase } = await import("@/supabase");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) break;
    const { data, error } = await supabase
      .from("schedule_blocks")
      .insert({
        title: ev.summary || "(no title)",
        start,
        end,
        color: "accent",
        allDay: false,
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
