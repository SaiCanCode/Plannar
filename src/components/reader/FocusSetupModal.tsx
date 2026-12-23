import { useEffect, useRef, useState } from "react";
import {
  CloudRain,
  Coffee,
  Music,
  Trees,
  Timer,
  Volume2,
  VolumeX,
  Waves,
  X,
  type LucideIcon,
} from "lucide-react";
import { ambientAudio } from "@/lib/ambientAudio";
import {
  READER_SOUNDS,
  SOUND_LABELS,
  type AmbientSound,
  type FocusConfig,
} from "@/lib/readerPrefs";
import { cn } from "@/lib/utils";

const DURATION_CHIPS = [15, 25, 30, 45, 60];
const MIN_MINUTES = 1;
const MAX_MINUTES = 240;

const SOUND_ICONS: Record<AmbientSound, LucideIcon> = {
  off: VolumeX,
  rain: CloudRain,
  forest: Trees,
  cafe: Coffee,
  pad: Waves,
  lofi: Music,
};

type ToggleKey =
  | "hideToolbar"
  | "hideTimer"
  | "hideProgress"
  | "hideAmbience"
  | "muteAlerts"
  | "fullscreen"
  | "keepAwake";

const TOGGLES: Array<{ key: ToggleKey; label: string; hint?: string }> = [
  { key: "hideToolbar", label: "Hide toolbar", hint: "Fades the header away while you read." },
  { key: "hideTimer", label: "Hide timer", hint: "Keeps the countdown out of sight." },
  { key: "hideProgress", label: "Hide progress", hint: "No percentages or page counts." },
  { key: "hideAmbience", label: "Turn off page ambience", hint: "Pauses the animated theme scene." },
  {
    key: "muteAlerts",
    label: "Silence in-app alerts",
    hint: "Stops PLANNAR pop-ups. Your browser can't block system notifications — use Do Not Disturb for those.",
  },
  { key: "fullscreen", label: "Fullscreen on start" },
  { key: "keepAwake", label: "Keep screen awake" },
];

interface FocusSetupModalProps {
  config: FocusConfig;
  bookTitle: string;
  /** Persist edits as the user changes settings. */
  onChange: (next: FocusConfig) => void;
  onStart: (config: FocusConfig) => void;
  onClose: () => void;
}

export function FocusSetupModal({ config, bookTitle, onChange, onStart, onClose }: FocusSetupModalProps) {
  const isPreset = DURATION_CHIPS.includes(config.minutes);
  const [custom, setCustom] = useState(isPreset ? "" : String(config.minutes));
  const [previewing, setPreviewing] = useState(false);
  const previewingRef = useRef(false);
  const startedRef = useRef(false);
  const configRef = useRef(config);
  configRef.current = config;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (!startedRef.current && previewingRef.current) {
        ambientAudio.stop();
      }
    };
  }, [onClose]);

  const patch = (partial: Partial<FocusConfig>) => {
    onChange({ ...configRef.current, ...partial });
  };

  const customValue = custom.trim() === "" ? null : Number(custom);
  const customError =
    custom.trim() !== "" && (customValue === null || !Number.isInteger(customValue) || customValue < MIN_MINUTES || customValue > MAX_MINUTES);

  const pickPreset = (minutes: number) => {
    setCustom("");
    patch({ minutes });
  };

  const handleCustom = (value: string) => {
    setCustom(value);
    const n = Number(value);
    if (value.trim() !== "" && Number.isInteger(n) && n >= MIN_MINUTES && n <= MAX_MINUTES) {
      patch({ minutes: n });
    }
  };

  const pickSound = (sound: AmbientSound) => {
    patch({ sound });
    if (sound === "off") {
      ambientAudio.stop();
      previewingRef.current = false;
      setPreviewing(false);
      return;
    }
    ambientAudio.start(sound, configRef.current.volume);
    previewingRef.current = true;
    setPreviewing(true);
  };

  const changeVolume = (percent: number) => {
    const volume = Math.min(1, Math.max(0, percent / 100));
    patch({ volume });
    if (previewingRef.current) ambientAudio.setVolume(volume);
  };

  const handleStart = () => {
    if (customError) return;
    startedRef.current = true;
    previewingRef.current = false;
    onStart(configRef.current);
  };

  const activeSound = config.sound;

  return (
    <div
      className="rd-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="focus-setup-title"
        data-testid="focus-setup"
        className="rd-modal rd-modal-focus"
      >
        <div className="rd-modal-head">
          <span className="rd-modal-icon">
            <Timer className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="focus-setup-title" className="rd-modal-title">
              Reading focus
            </h2>
            <p className="rd-modal-subtitle">Set a timer, pick a sound, and leave the rest behind.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close focus setup" className="rd-icon-btn">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rd-modal-body">
          <p className="rd-modal-book">
            <span className="rd-modal-book-label">Reading</span>
            <span className="truncate">{bookTitle}</span>
          </p>

          <section className="rd-section" aria-label="Session length">
            <div className="rd-section-head">
              <h3 className="rd-section-title">How long?</h3>
              <span className="rd-section-value">
                {config.minutes} min
              </span>
            </div>
            <div className="rd-chip-row">
              {DURATION_CHIPS.map((minutes) => {
                const active = custom.trim() === "" && config.minutes === minutes;
                return (
                  <button
                    key={minutes}
                    type="button"
                    aria-pressed={active}
                    onClick={() => pickPreset(minutes)}
                    className={cn("rd-chip", active && "rd-chip-active")}
                  >
                    {minutes} min
                  </button>
                );
              })}
              <label className="rd-custom-duration">
                <span className="sr-only">Custom minutes</span>
                <input
                  type="number"
                  min={MIN_MINUTES}
                  max={MAX_MINUTES}
                  inputMode="numeric"
                  aria-label="Custom minutes"
                  placeholder="Custom"
                  value={custom}
                  onChange={(e) => handleCustom(e.target.value)}
                  className="rd-mini-input"
                />
                <span className="rd-custom-suffix">min</span>
              </label>
            </div>
            {customError && (
              <p role="alert" className="rd-error-text">
                Choose a whole number of minutes between {MIN_MINUTES} and {MAX_MINUTES}.
              </p>
            )}
          </section>

          <section className="rd-section" aria-label="Background sound">
            <div className="rd-section-head">
              <h3 className="rd-section-title">Background sound</h3>
              <span className="rd-section-value">
                {activeSound === "off" ? "Silent" : SOUND_LABELS[activeSound]}
              </span>
            </div>
            <div className="rd-chip-row">
              {READER_SOUNDS.map((sound) => {
                const Icon = SOUND_ICONS[sound];
                const active = activeSound === sound;
                return (
                  <button
                    key={sound}
                    type="button"
                    aria-pressed={active}
                    onClick={() => pickSound(sound)}
                    className={cn("rd-chip rd-chip-icon", active && "rd-chip-active")}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {SOUND_LABELS[sound]}
                  </button>
                );
              })}
            </div>
            <div className={cn("rd-volume-row", activeSound === "off" && "opacity-45")}>
              <VolumeX className="h-4 w-4 shrink-0" />
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                aria-label="Ambient volume"
                value={Math.round(config.volume * 100)}
                disabled={activeSound === "off"}
                onChange={(e) => changeVolume(Number(e.target.value))}
                className="rd-range"
              />
              <Volume2 className="h-4 w-4 shrink-0" />
              <span className="rd-volume-value">{Math.round(config.volume * 100)}%</span>
            </div>
            <p className="rd-hint">
              {previewing && activeSound !== "off"
                ? "Playing a preview — it fades out when you press Start."
                : "Sounds are generated on your device. Nothing is streamed or downloaded."}
            </p>
          </section>

          <section className="rd-section" aria-label="What to hide during focus">
            <div className="rd-section-head">
              <h3 className="rd-section-title">During focus</h3>
            </div>
            <div className="rd-toggle-grid">
              {TOGGLES.map(({ key, label, hint }) => {
                const checked = config[key];
                return (
                  <div key={key} className="rd-toggle-row">
                    <div className="min-w-0 flex-1">
                      <div className="rd-toggle-label">{label}</div>
                      {hint && <div className="rd-toggle-hint">{hint}</div>}
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      aria-label={label}
                      onClick={() => patch({ [key]: !checked })}
                      className={cn("rd-switch", checked && "rd-switch-on")}
                    >
                      <span className="rd-switch-knob" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="rd-modal-foot">
          <button type="button" onClick={onClose} className="rd-btn rd-btn-ghost">
            Just read
          </button>
          <button
            type="button"
            onClick={handleStart}
            disabled={customError}
            className="rd-btn rd-btn-primary"
            aria-label="Start focus session"
          >
            <Timer className="h-4 w-4" />
            Start focus · {config.minutes} min
          </button>
        </div>
      </div>
    </div>
  );
}
