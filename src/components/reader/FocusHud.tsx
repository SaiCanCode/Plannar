import { Headphones, Square, Timer } from "lucide-react";
import { SOUND_LABELS, type AmbientSound } from "@/lib/readerPrefs";

export function formatRemaining(totalSeconds: number): string {
  const secs = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatMinutesLabel(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

interface FocusHudProps {
  remainingSeconds: number;
  plannedSeconds: number;
  sound: AmbientSound;
  hideTimer: boolean;
  onEnd: () => void;
}

/** Small always-available pill during a focus session: countdown, sound, End. */
export function FocusHud({ remainingSeconds, plannedSeconds, sound, hideTimer, onEnd }: FocusHudProps) {
  const elapsedFraction =
    plannedSeconds > 0 ? Math.min(1, Math.max(0, 1 - remainingSeconds / plannedSeconds)) : 0;
  return (
    <div
      className="rd-hud"
      data-testid="focus-hud"
      data-sound={sound}
      role="status"
      aria-label="Focus session in progress"
    >
      <span className="rd-hud-progress" aria-hidden="true" style={{ width: `${elapsedFraction * 100}%` }} />
      {!hideTimer && (
        <span className="rd-hud-time" data-testid="focus-remaining" title="Time remaining">
          <Timer className="h-4 w-4" />
          <span className="tabular-nums">{formatRemaining(remainingSeconds)}</span>
        </span>
      )}
      {sound !== "off" && (
        <span className="rd-hud-sound" title="Background sound playing" data-testid="focus-sound">
          <Headphones className="h-4 w-4" />
          {SOUND_LABELS[sound]}
        </span>
      )}
      <button type="button" onClick={onEnd} className="rd-hud-end" aria-label="End focus session">
        <Square className="h-3.5 w-3.5" fill="currentColor" />
        End focus
      </button>
    </div>
  );
}
