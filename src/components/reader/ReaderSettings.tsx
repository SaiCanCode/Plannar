import { useEffect } from "react";
import { Minus, Plus, X } from "lucide-react";
import {
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  READER_SURFACES,
  SURFACE_LABELS,
  type ReaderFont,
  type ReaderPrefs,
  type ReaderSurface,
  type ReaderWidth,
} from "@/lib/readerPrefs";
import { READER_SURFACE_COLORS } from "./types";
import { cn } from "@/lib/utils";

const LINE_HEIGHTS: Array<{ value: number; label: string }> = [
  { value: 1.5, label: "Tight" },
  { value: 1.7, label: "Cozy" },
  { value: 2.0, label: "Airy" },
];

const FONTS: Array<{ value: ReaderFont; label: string; sample: string }> = [
  { value: "serif", label: "Serif", sample: "Georgia, serif" },
  { value: "sans", label: "Sans", sample: "Inter, system-ui, sans-serif" },
];

const WIDTHS: Array<{ value: ReaderWidth; label: string }> = [
  { value: "narrow", label: "Narrow" },
  { value: "medium", label: "Medium" },
  { value: "wide", label: "Wide" },
];

interface ReaderSettingsProps {
  prefs: ReaderPrefs;
  onChange: (next: ReaderPrefs) => void;
  onClose: () => void;
}

/** Typography + reading surface popover. */
export function ReaderSettings({ prefs, onChange, onClose }: ReaderSettingsProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const patch = (partial: Partial<ReaderPrefs>) => onChange({ ...prefs, ...partial });

  return (
    <div role="dialog" aria-label="Reader settings" data-testid="reader-settings" className="rd-popover">
      <div className="rd-popover-head">
        <h3 className="rd-popover-title">Reading settings</h3>
        <button type="button" onClick={onClose} aria-label="Close reader settings" className="rd-icon-btn">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="rd-setting">
        <div className="rd-setting-label">Page</div>
        <div className="rd-surface-row">
          {READER_SURFACES.map((surface: ReaderSurface) => {
            const colors = READER_SURFACE_COLORS[surface];
            const active = prefs.surface === surface;
            return (
              <button
                key={surface}
                type="button"
                aria-pressed={active}
                aria-label={`Page colour ${SURFACE_LABELS[surface]}`}
                onClick={() => patch({ surface })}
                className={cn("rd-surface-btn", active && "rd-surface-btn-active")}
              >
                <span
                  className="rd-swatch"
                  style={{ backgroundColor: colors.bg, color: colors.text, borderColor: colors.link }}
                >
                  Aa
                </span>
                <span>{SURFACE_LABELS[surface]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rd-setting">
        <div className="rd-setting-head">
          <span className="rd-setting-label">Text size</span>
          <span className="rd-setting-value">{prefs.fontSize}px</span>
        </div>
        <div className="rd-stepper">
          <button
            type="button"
            aria-label="Decrease font size"
            onClick={() => patch({ fontSize: Math.max(FONT_SIZE_MIN, prefs.fontSize - 1) })}
            disabled={prefs.fontSize <= FONT_SIZE_MIN}
            className="rd-step-btn"
          >
            <Minus className="h-4 w-4" />
          </button>
          <div className="rd-stepper-track" aria-hidden="true">
            <div
              className="rd-stepper-fill"
              style={{
                width: `${Math.round(((prefs.fontSize - FONT_SIZE_MIN) / (FONT_SIZE_MAX - FONT_SIZE_MIN)) * 100)}%`,
              }}
            />
          </div>
          <button
            type="button"
            aria-label="Increase font size"
            onClick={() => patch({ fontSize: Math.min(FONT_SIZE_MAX, prefs.fontSize + 1) })}
            disabled={prefs.fontSize >= FONT_SIZE_MAX}
            className="rd-step-btn"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="rd-setting">
        <div className="rd-setting-label">Line spacing</div>
        <div className="rd-seg" role="group" aria-label="Line spacing">
          {LINE_HEIGHTS.map(({ value, label }) => {
            const active = Math.abs(prefs.lineHeight - value) < 0.051;
            return (
              <button
                key={label}
                type="button"
                aria-pressed={active}
                aria-label={`Line spacing ${label}`}
                onClick={() => patch({ lineHeight: value })}
                className={cn("rd-seg-btn", active && "rd-seg-btn-active")}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rd-setting">
        <div className="rd-setting-label">Typeface</div>
        <div className="rd-seg" role="group" aria-label="Typeface">
          {FONTS.map(({ value, label, sample }) => {
            const active = prefs.font === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                aria-label={`Typeface ${label}`}
                onClick={() => patch({ font: value })}
                style={{ fontFamily: sample }}
                className={cn("rd-seg-btn", active && "rd-seg-btn-active")}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rd-setting">
        <div className="rd-setting-label">Column width</div>
        <div className="rd-seg" role="group" aria-label="Column width">
          {WIDTHS.map(({ value, label }) => {
            const active = prefs.width === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                aria-label={`Column width ${label}`}
                onClick={() => patch({ width: value })}
                className={cn("rd-seg-btn", active && "rd-seg-btn-active")}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
