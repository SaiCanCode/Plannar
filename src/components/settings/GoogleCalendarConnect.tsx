"use client";

import { useCallback, useEffect, useState } from "react";
import { Calendar, CloudOff, Link, RefreshCw, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import {
  googleCalendarConfigured,
  authUrl,
  clearToken,
  checkConnection,
  disconnectGoogle,
  importEvents,
  unpullBlock,
  googleEventForPlannarId,
} from "@/lib/googleCalendar";
import { cn } from "@/lib/utils";
import { useSchedule } from "@/hooks/useSchedule";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";

const AUTOPUSH_KEY = "plannar-gcal-autopush";

export function GoogleCalendarConnect() {
  const { blocks, deleteBlock } = useSchedule();
  const [status, setStatus] = useState<"idle" | "importing" | "done" | "error">("idle");
  const [detail, setDetail] = useState<string | null>(null);
  const [autoPush, setAutoPush] = useState(false);
  const [connected, setConnected] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  // Connection state lives server-side; ask the Edge Function once on mount
  // (and again whenever the user returns here from the OAuth callback).
  useEffect(() => {
    let active = true;
    checkConnection().then((ok) => {
      if (active) setConnected(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleConnect = () => {
    if (!googleCalendarConfigured()) {
      setDetail(
        "Google Calendar isn't configured yet. Set VITE_GOOGLE_CALENDAR_CLIENT_ID in your .env " +
          "file, add your app's redirect URI in Google Cloud Console, then restart PLANNAR."
      );
      return;
    }
    window.location.href = authUrl();
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setDetail(null);
    // Revokes at Google and deletes the stored tokens server-side.
    const result = await disconnectGoogle();
    // Also scrub legacy localStorage keys from the old implicit-flow build.
    clearToken();
    setDisconnecting(false);
    setConnected(false);
    if (!result.ok) {
      setStatus("error");
      setDetail(result.error ?? "Couldn't disconnect. Try again.");
      return;
    }
    setStatus("done");
    setDetail("Disconnected. Google Calendar access was revoked.");
    successToast("Google Calendar disconnected.");
    haptic("light");
  };

  const handleImport = useCallback(async () => {
    setStatus("importing");
    setDetail(null);
    try {
      const prevMonth = new Date();
      prevMonth.setDate(prevMonth.getDate() - 30);
      const nextMonth = new Date();
      nextMonth.setDate(nextMonth.getDate() + 30);
      const result = await importEvents(prevMonth.toISOString(), nextMonth.toISOString());
      setStatus("done");
      setDetail(
        `Imported ${result.imported} event${result.imported === 1 ? "" : "s"} (${
          result.skipped
        } already in Plannar or all-day).`
      );
      successToast(
        `Imported ${result.imported} event${result.imported === 1 ? "" : "s"}.`
      );
      haptic(result.imported > 0 ? "success" : "light");
    } catch (error) {
      setStatus("error");
      setDetail(error instanceof Error ? error.message : "Import failed.");
    }
  }, []);

  const toggleAutoPush = () => {
    const next = !autoPush;
    setAutoPush(next);
    try {
      localStorage.setItem(AUTOPUSH_KEY, next ? "1" : "0");
    } catch {
      // ignore
    }
    successToast(
      next
        ? "Auto-send to Google Calendar turned on."
        : "Auto-send to Google Calendar turned off."
    );
    haptic("tap");
  };

  const handleDeleteBlock = (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}" and remove it from Google Calendar?`)) return;
    void unpullBlock(id).catch(() => {});
    deleteBlock(id);
  };

  const redirectUri =
    typeof location !== "undefined" ? `${location.origin}/__google-calendar-callback` : "";

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="icon-tile icon-tile-soft">
            <Calendar className="h-4 w-4" />
          </span>
          <CardTitle>Google Calendar</CardTitle>
        </div>
        <CardDescription>
          Import events from Google Calendar into your Plannar schedule, and send
          new Plannar blocks to Google Calendar so they appear on your phone and
          other apps.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3.5">
        {!googleCalendarConfigured() && (
          <div className="panel p-3 rounded-xl bg-[color-mix(in_srgb,var(--pl-danger)_12%,transparent)] border border-[color:var(--pl-danger)]">
            <p className="text-sm font-medium text-ink">Not configured</p>
            <p className="mt-1 text-xs text-muted">
              Set <span className="font-mono">VITE_GOOGLE_CALENDAR_CLIENT_ID</span> in your .env
              file to your Google Cloud Console OAuth client ID (web app), register
              the redirect URI below, then restart PLANNAR.
            </p>
            <p className="mt-2 text-xs font-mono text-muted break-all">
              Redirect URI: {redirectUri}
            </p>
          </div>
        )}

        <div className="panel flex items-center justify-between gap-4 p-3.5">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-ink">Connected account</div>
            <div className="text-xs text-muted">
              {connected ? "Yes — Google Calendar is linked." : "Not connected."}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {connected ? (
              <Button variant="danger" size="sm" onClick={handleDisconnect} disabled={disconnecting}>
                <Trash2 className="h-4 w-4" /> Disconnect
              </Button>
            ) : (
              <Button size="sm" onClick={handleConnect}>
                <Link className="h-4 w-4" /> Connect Google Calendar
              </Button>
            )}
          </div>
        </div>

        <div className="panel flex items-center justify-between gap-4 p-3.5">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-ink">Auto-send new blocks</div>
            <div className="text-xs text-muted">
              When on, every schedule block you add or edit is also created on
              Google Calendar.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoPush}
            aria-label="Auto-send new blocks to Google Calendar"
            onClick={toggleAutoPush}
            className={cn("motion-switch", autoPush && "motion-switch-on")}
          >
            <span className="motion-switch-knob" />
          </button>
        </div>

        <div className="panel flex items-center justify-between gap-4 p-3.5">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-ink">Import events</div>
            <div className="text-xs text-muted">
              Pull events from the last 30 days and next 30 days into Plannar.
              All-day events are skipped.
            </div>
          </div>
          <Button
            size="sm"
            disabled={!connected || status === "importing"}
            onClick={handleImport}
          >
            <RefreshCw
              className={cn(
                "h-4 w-4 mr-2",
                status === "importing" ? "animate-spin" : ""
              )}
            />
            {status === "importing" ? "Importing…" : "Import now"}
          </Button>
        </div>

        {detail && (
          <div
            className={cn(
              "rounded-lg p-2.5 text-xs",
              status === "error"
                ? "bg-[color-mix(in_srgb,var(--pl-danger)_12%,transparent)] border border-[color:var(--pl-danger)] text-danger"
                : "bg-[color-mix(in_srgb,var(--pl-success)_12%,transparent)] border border-[color:var(--pl-success)] text-success"
            )}
          >
            {detail}
          </div>
        )}

        <div className="text-[10px] uppercase tracking-wider text-muted mb-1">
          Blocks synced with Google Calendar
        </div>
        <div className="space-y-1">
          {blocks
            .filter((b) => !!googleEventForPlannarId(b.id))
            .map((block) => {
              const gId = googleEventForPlannarId(block.id)!;
              return (
                <div key={block.id} className="panel flex items-center justify-between gap-3 p-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-ink truncate">{block.title}</div>
                    <div className="text-[10px] text-muted truncate">
                      {new Date(block.start).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-muted truncate max-w-[140px]">
                    gcal:{gId.slice(0, 12)}…
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteBlock(block.id, block.title);
                    }}
                    aria-label={`Unlink "${block.title}" from Google Calendar`}
                    className="icon-ghost-btn text-danger -mr-1"
                  >
                    <CloudOff className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
        </div>
      </CardContent>
      <CardFooter className="pt-3">
        <p className="text-[10px] text-muted">
          Google tokens live server-side in your Supabase project; PLANNAR talks to
          Google only through its Edge Function. Disconnecting revokes access and
          deletes them.
        </p>
      </CardFooter>
    </Card>
  );
}
