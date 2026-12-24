/**
 * Time input that leans on the platform's own picker: a native
 * `<input type="time">` styled like every other field. Android / iOS open the
 * system time dialog (reliable inside the Capacitor webview), desktop shows
 * Chrome's compact stepper field. Emits `HH:MM` (or empty string).
 */

interface TimePickerProps {
  label: string;
  value: string; // "HH:MM" or ""
  onChange: (value: string) => void;
  /** Accepted for compatibility; native time inputs render their own hint. */
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  /** If set, shows a "remind N min before" hint. */
  leadMinutes?: number;
}

export function TimePicker({
  label,
  value,
  onChange,
  disabled = false,
  required = false,
  leadMinutes,
}: TimePickerProps) {
  return (
    <div className="w-full min-w-0 space-y-1.5">
      <label className="block text-[11px] font-semibold text-muted uppercase tracking-[0.12em]">
        {label}
      </label>
      <input
        type="time"
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="input min-w-0"
      />
      {!value && leadMinutes != null && (
        <p className="text-[11px] leading-snug text-muted">
          Reminds {leadMinutes} min before.
        </p>
      )}
      {required && !value && (
        <p className="text-xs text-danger" role="alert">
          A time is required.
        </p>
      )}
    </div>
  );
}
