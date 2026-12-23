import { useEffect } from "react";
import { BookOpenText, Coffee, Sparkles } from "lucide-react";
import { formatMinutesLabel } from "./FocusHud";

export interface SessionSummary {
  natural: boolean;
  seconds: number;
  pagesRead: number;
  percentFrom: number;
  percentTo: number;
  totalPages: number | null;
  plannedMinutes: number;
  sound: string;
}

interface SessionCompleteModalProps {
  summary: SessionSummary;
  bookTitle: string;
  onTakeBreak: () => void;
  onKeepReading: () => void;
}

/** Shown when a focus timer finishes (or is ended early). */
export function SessionCompleteModal({
  summary,
  bookTitle,
  onTakeBreak,
  onKeepReading,
}: SessionCompleteModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onKeepReading();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKeepReading]);

  const fromPct = Math.round(summary.percentFrom * 100);
  const toPct = Math.round(summary.percentTo * 100);
  const gained = Math.max(0, toPct - fromPct);
  const minutesLabel = formatMinutesLabel(summary.seconds);
  const pages = summary.pagesRead;

  return (
    <div className="rd-overlay">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-summary-title"
        data-testid="session-summary"
        className="rd-modal rd-modal-summary"
      >
        <div className="rd-summary-hero">
          <span className="rd-summary-icon">
            {summary.natural ? <Sparkles className="h-6 w-6" /> : <Coffee className="h-6 w-6" />}
          </span>
          <h2 id="session-summary-title" className="rd-summary-title">
            {summary.natural ? "Time's up — you've worked hard." : "Focus ended — good reading."}
          </h2>
          <p className="rd-summary-text">
            {summary.natural
              ? `You read “${bookTitle}” for ${minutesLabel}${
                  pages > 0 ? `, about ${pages} ${pages === 1 ? "page" : "pages"}` : ""
                }. Take a break — stretch, look out a window, sip some water.`
              : `You focused on “${bookTitle}” for ${minutesLabel}${
                  pages > 0 ? ` and read about ${pages} ${pages === 1 ? "page" : "pages"}` : ""
                }. Take a break whenever you're ready.`}
          </p>
        </div>

        <div className="rd-summary-stats">
          <div className="rd-stat">
            <span className="rd-stat-value">{minutesLabel}</span>
            <span className="rd-stat-label">Focused</span>
          </div>
          <div className="rd-stat">
            <span className="rd-stat-value" data-testid="summary-pages">
              {summary.totalPages !== null ? pages : "—"}
            </span>
            <span className="rd-stat-label">Pages read</span>
          </div>
          <div className="rd-stat">
            <span className="rd-stat-value" data-testid="summary-progress">
              {fromPct}% → {toPct}%
            </span>
            <span className="rd-stat-label">
              {gained > 0 ? `+${gained}% of the book` : "Book progress"}
            </span>
          </div>
        </div>

        <p className="rd-summary-break">
          <BookOpenText className="h-4 w-4 shrink-0" />
          Your place is saved — pick up right here whenever you come back.
        </p>

        <div className="rd-modal-foot">
          <button type="button" onClick={onKeepReading} className="rd-btn rd-btn-ghost">
            Keep reading
          </button>
          <button type="button" onClick={onTakeBreak} className="rd-btn rd-btn-primary" aria-label="Take a break">
            <Coffee className="h-4 w-4" />
            Take a break
          </button>
        </div>
      </div>
    </div>
  );
}
