import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { captureCallbackToken } from "@/lib/googleCalendar";

export function GoogleCalendarCallback() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"idle" | "connected" | "error">("idle");

  useEffect(() => {
    const { accessToken } = captureCallbackToken();
    if (accessToken) {
      setStatus("connected");
      const t = window.setTimeout(() => navigate("/settings"), 1200);
      return () => window.clearTimeout(t);
    }
    setStatus("error");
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
          <p className="mt-1 text-xs text-muted">No access token was returned by Google.</p>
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
