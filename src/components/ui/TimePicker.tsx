/**
 * Friendlier time input than a bare `<input type="time">`.
 *
 * Shows the chosen time as a chip, with a clock grid of 15-minute slots (06:00
 * to 23:45) plus a free-text "custom" option. Emits `HH:MM` (or empty string).
 */

import { useState } from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/Input";

const SLOT_STEP = 15;
const DAY_START = 6; // 06:00
const DAY_END = 24; // exclusive

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function slots() {
  const out: string[] = [];
  for (let h = DAY_START; h < DAY_END; h++) {
    for (let m = 0; m < 60; m += SLOT_STEP) {
      out.push(`${pad(h)}:${pad(m)}`);
    }
  }
  return out;
}

interface TimePickerProps {
  label: string;
  value: string; // "HH:MM" or ""
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  leadMinutes?: number; // if set, show "remind leadMinutes before" hint
}

export function TimePicker({
  label,
  value,
  onChange,
  placeholder = "e.g. 09:30",
  disabled = false,
  required = false,
  leadMinutes,
}: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const allSlots = slots();

  const isValid = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

  const setValue = (v: string) => {
    setCustom(v);
    setOpen(false);
    onChange(v);
  };

  return (
    <div className="w-full min-w-0 space-y-1.5">
      <label className="block text-[11px] font-semibold text-muted uppercase tracking-[0.12em]">
        {label}
      </label>

      <div
        className={cn(
          "relative inline-block w-full",
          disabled && "opacity-60 pointer-events-none"
        )}
      >
        <Input
          label={label}
          value={custom || value}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => {
            const v = e.target.value.trim();
            setCustom(v);
            if (!v) {
              onChange("");
            } else if (isValid(v)) {
              onChange(v);
            }
          }}
        />
        {(!custom && !value) && (
          <p className="text-[11px] text-muted mt-1">
            {leadMinutes != null
              ? `Reminds {leadMinutes} min before. Pick a time or type one (HH:MM).`
              : "Pick a time or type one (HH:MM)."}
          </p>
        )}
      </div>

      {open && (
        <div className="panel border border-border mt-1 z-20 w-full max-w-xs">
          <div className="p-2.5 border-b border-border">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                Quick pick
              </span>
              <input
                type="text"
                value={custom}
                placeholder="HH:MM"
                onChange={(e) => setCustom(e.target.value.trim())}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const v = custom.trim();
                    if (isValid(v)) setValue(v);
                  }
                }}
                className="input flex-1 min-w-0 text-[12px]"
              />
            </div>
          </div>
          <div className="grid grid-cols-6 gap-1 p-2.5">
            {allSlots.map((slot) => {
              const active = slot === value || slot === custom;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setValue(slot)}
                  disabled={disabled}
                  aria-label={`Set time ${slot}`}
                  className={cn(
                    "text-xs px-1.5 py-1.5 rounded-lg transition-colors",
                    active
                      ? "bg-accent text-white shadow-md"
                      : "text-muted hover:bg-surface hover:text-ink"
                  )}
                >
                  {slot}
                </button>
              );
            })}
          </div>
          <div className="border-t border-border p-2 text-[11px] text-muted text-center">
            Click a slot, or type a custom time and press Enter.
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        disabled={disabled}
        aria-label={open ? "Close time picker" : "Open time picker"}
        className={cn(
          "mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-accent-hover underline-offset-4",
          disabled && "opacity-60 pointer-events-none"
        )}
      >
        {open ? <Clock className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
        <span>{open ? "Close clock" : "Pick a time"}</span>
      </button>

      {required && (!custom && !value) && (
        <p className="text-xs text-danger" role="alert">
          A time is required.
        </p>
      )}
    </div>
  );
}
