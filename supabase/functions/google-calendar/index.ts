import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

declare const Deno: {
  env: {
    get(name: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID")!;
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CALENDAR_API = "https://www.googleapis.com/calendar/v3";
const TOKEN_API = "https://oauth2.googleapis.com/token";

/* The function is called directly from the browser (the OAuth callback page and
   the Settings card), so it must answer CORS preflights and stamp every
   response - including the 401/400 error paths - or the fetch throws. Auth is
   via the Authorization Bearer JWT (no cookies), so a permissive origin is safe. */
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

interface Connection {
  access_token: string;
  refresh_token: string;
  expires_at: string;
}

async function loadConnection(
  supabase: ReturnType<typeof createClient>,
  userId: string
): Promise<Connection | null> {
  const { data } = await supabase
    .from("google_calendar_connections")
    .select("access_token, refresh_token, expires_at")
    .eq("user_id", userId)
    .maybeSingle();
  return (data as Connection | null) ?? null;
}

/** Exchange the stored refresh token for a fresh access token and persist it. */
async function refreshAccessToken(
  supabase: ReturnType<typeof createClient>,
  userId: string
): Promise<string | null> {
  const conn = await loadConnection(supabase, userId);
  if (!conn?.refresh_token) return null;
  const res = await fetch(TOKEN_API, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: conn.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const tokens = await res.json();
  if (!res.ok || !tokens.access_token) return null;
  await supabase
    .from("google_calendar_connections")
    .update({
      access_token: tokens.access_token,
      expires_at: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  return tokens.access_token as string;
}

/**
 * Call the Google Calendar API with the user's stored token. Refreshes an
 * expired (or just-rejected) access token once and retries the call.
 */
async function calendarFetch(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  conn: Connection,
  path: string,
  init?: RequestInit
): Promise<Response> {
  let token = conn.access_token;
  const expiresAtMs = Date.parse(conn.expires_at);
  if (!token || !(expiresAtMs - 60_000 > Date.now())) {
    token = (await refreshAccessToken(supabase, userId)) ?? "";
    if (!token) {
      return json({ error: "not_connected" }, 400);
    }
  }
  let res = await fetch(`${CALENDAR_API}${path}`, {
    ...init,
    headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    const refreshed = await refreshAccessToken(supabase, userId);
    if (refreshed) {
      res = await fetch(`${CALENDAR_API}${path}`, {
        ...init,
        headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${refreshed}` },
      });
    }
  }
  return res;
}

/** Pull one readable message out of a Google error response. */
async function googleError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    const err = body?.error;
    if (typeof err === "string") return err;
    if (typeof err?.message === "string") return err.message;
    if (typeof body?.error_description === "string") return body.error_description;
  } catch {
    // empty body
  }
  return `Google Calendar API error ${res.status}`;
}

Deno.serve(async (req) => {
  // CORS preflight must be answered before anything else.
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // 1. Verify caller's Supabase JWT (from Authorization header)
  const authHeader = req.headers.get("Authorization");
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const jwt = authHeader?.replace("Bearer ", "");
  const { data: { user }, error } = await supabase.auth.getUser(jwt);
  if (error || !user) {
    return json({ error: "unauthorized" }, 401);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }

  if (body.action === "exchange") {
    const { code, redirectUri } = body;
    const tokenRes = await fetch(TOKEN_API, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: String(code ?? ""),
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: String(redirectUri ?? ""),
        grant_type: "authorization_code",
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokenRes.ok) {
      return json({ error: tokens }, 400);
    }

    await supabase.from("google_calendar_connections").upsert({
      user_id: user.id,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
      scope: tokens.scope,
      updated_at: new Date().toISOString(),
    });

    return json({ connected: true }, 200);
  }

  if (body.action === "status") {
    const conn = await loadConnection(supabase, user.id);
    return json({ connected: !!conn }, 200);
  }

  if (body.action === "disconnect") {
    const conn = await loadConnection(supabase, user.id);
    if (conn) {
      // Revoke at Google so the grant disappears from the user's account.
      await fetch(
        `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(conn.access_token)}`,
        { method: "POST" }
      );
      await supabase
        .from("google_calendar_connections")
        .delete()
        .eq("user_id", user.id);
    }
    return json({ disconnected: true }, 200);
  }

  /* ---- Calendar API proxy: tokens never leave this function ---- */

  if (body.action === "list") {
    const timeMin = String(body.timeMin ?? "");
    const timeMax = String(body.timeMax ?? "");
    if (!timeMin || !timeMax) {
      return json({ error: "timeMin and timeMax are required" }, 400);
    }
    const conn = await loadConnection(supabase, user.id);
    if (!conn) return json({ error: "not_connected" }, 400);
    const res = await calendarFetch(
      supabase,
      user.id,
      conn,
      `/calendars/primary/events?timeMin=${encodeURIComponent(timeMin)}` +
        `&timeMax=${encodeURIComponent(timeMax)}&singleEvents=true&orderBy=startTime&maxResults=2500`
    );
    if (!res.ok) return json({ error: await googleError(res) }, 502);
    const data = await res.json();
    const events = (data.items ?? []).filter((e: { status?: string }) => e.status !== "cancelled");
    return json({ events }, 200);
  }

  if (body.action === "insert") {
    const { summary, start, end, timeZone } = body;
    const conn = await loadConnection(supabase, user.id);
    if (!conn) return json({ error: "not_connected" }, 400);
    const res = await calendarFetch(supabase, user.id, conn, "/calendars/primary/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        summary,
        start: { dateTime: start, timeZone: timeZone || "UTC" },
        end: { dateTime: end, timeZone: timeZone || "UTC" },
      }),
    });
    if (!res.ok) return json({ error: await googleError(res) }, 502);
    const data = await res.json();
    return json({ eventId: data.id }, 200);
  }

  if (body.action === "update") {
    const { googleEventId, summary, start, end, timeZone } = body;
    if (!googleEventId) return json({ error: "googleEventId is required" }, 400);
    const conn = await loadConnection(supabase, user.id);
    if (!conn) return json({ error: "not_connected" }, 400);
    const tz = timeZone || "UTC";
    const res = await calendarFetch(
      supabase,
      user.id,
      conn,
      `/calendars/primary/events/${encodeURIComponent(String(googleEventId))}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(summary !== undefined && summary !== null && { summary }),
          ...(start && end && {
            start: { dateTime: start, timeZone: tz },
            end: { dateTime: end, timeZone: tz },
          }),
        }),
      }
    );
    if (!res.ok) return json({ error: await googleError(res) }, 502);
    const data = await res.json();
    return json({ eventId: data.id }, 200);
  }

  if (body.action === "delete") {
    const { googleEventId } = body;
    if (!googleEventId) return json({ error: "googleEventId is required" }, 400);
    const conn = await loadConnection(supabase, user.id);
    if (!conn) return json({ error: "not_connected" }, 400);
    const res = await calendarFetch(
      supabase,
      user.id,
      conn,
      `/calendars/primary/events/${encodeURIComponent(String(googleEventId))}`,
      { method: "DELETE" }
    );
    // 404/410 = already gone on Google's side; treat as success.
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      return json({ error: await googleError(res) }, 502);
    }
    return json({ deleted: true }, 200);
  }

  return json({ error: "unknown action" }, 400);
});
