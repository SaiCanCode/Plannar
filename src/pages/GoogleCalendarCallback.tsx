import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase, supabaseUrl } from "@/supabase";
import { consumeAuthState } from "@/lib/googleCalendar";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";

/** Turn an Edge Function / Google error payload into one readable line. */
function describeExchangeError(status: number, raw: unknown): string {
  if (raw && typeof raw === "object") {
    const err = raw as { error?: unknown; error_description?: unknown; message?: unknown };
    if (typeof err.error_description === "string" && err.error_description) {
      return err.error_description;
    }
    if (typeof err.message === "string" && err.message) return err.message;
    if (typeof err.error === "string" && err.error) return err.error;
  }
  if (status === 401) {
    return "Your PLANNAR session expired. Sign in again, then connect Google Calendar.";
  }
  if (status === 400) {
    return "Google rejected the authorization code (it may have expired or been used already). Start the connection again from Settings.";
  }
  return `Connection service error (${status}). Try again from Settings.`;
}

export function GoogleCalendarCallback() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"idle" | "connected" | "error">("idle");
  const [detail, setDetail] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  /* Guards the whole exchange so React's dev double-invocation can't consume
     the one-time code twice (the second fetch would fail with invalid_grant). */
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("error");
    const code = params.get("code");
    const state = params.get("state");

    if (oauthError) {
      setDetail(
        params.get("error_description") ||
          "Google returned an error and the connection was not made."
      );
      setStatus("error");
      return;
    }

    if (!code) {
      setDetail(
        "No authorization code came back from Google. Start the connection again from Settings."
      );
      setStatus("error");
      return;
    }

    // CSRF check: the state generated when redirecting to Google must come
    // back untouched. Fail closed on a missing or different state.
    if (!state || state !== consumeAuthState()) {
      setDetail(
        "Security check failed (state mismatch). Start the connection again from Settings."
      );
      setStatus("error");
      return;
    }

    // Wipe code/state from the address bar before anything async runs so a
    // reload can never replay the one-time code.
    try {
      window.history.replaceState(null, document.title, window.location.pathname);
    } catch {
      // ignore
    }

    const exchange = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          setDetail(
            "Sign in to PLANNAR first, then connect Google Calendar again from Settings."
          );
          setStatus("error");
          return;
        }

        const res = await fetch(`${supabaseUrl}/functions/v1/google-calendar`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            action: "exchange",
            code,
            redirectUri: `${window.location.origin}/__google-calendar-callback`,
          }),
        });

        const body = (await res.json().catch(() => null)) as
          | { connected?: boolean; error?: unknown }
          | null;

        if (!res.ok || !body?.connected) {
          setDetail(describeExchangeError(res.status, body?.error));
          setStatus("error");
          return;
        }

        setStatus("connected");
        successToast("Google Calendar connected.");
        haptic("success");
        timerRef.current = window.setTimeout(() => navigate("/settings"), 1200);
      } catch {
        setDetail(
          "Couldn't reach the connection service. Check your internet and try again from Settings."
        );
        setStatus("error");
      }
    };

    void exchange();

    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [navigate]);

  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      {status === "connected" ? (
        <>
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success text-white text-xl font-bold mb-3">
            ✓
          </div>
          <h2 className="text-lg font-semibold text-ink">Google Calendar connected</h2>
          <p className="mt-1 text-xs text-muted">Redirecting you back to Settings…</p>
        </>
      ) : (
        <>
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-danger text-white text-xl font-bold mb-3">
            !
          </div>
          <h2 className="text-lg font-semibold text-ink">Connection failed</h2>
          <p className="mt-1 max-w-sm text-xs text-muted">
            {detail ?? "Google didn't finish the connection."}
          </p>
          <p className="mt-3">
            <a
              href="/settings"
              className="text-accent underline underline-offset-2 hover:text-accent-hover"
            >
              Back to Settings
            </a>
          </p>
        </>
      )}
    </div>
  );
}
