import type { ReaderLocation } from "./readerDb";

/** Reader-wide preferences, persisted on this device (localStorage). */

export type ReaderSurface = "paper" | "sepia" | "night" | "black";
export type ReaderFont = "serif" | "sans";
export type ReaderWidth = "narrow" | "medium" | "wide";
export type AmbientSound = "off" | "rain" | "forest" | "cafe" | "pad" | "lofi";

export interface FocusConfig {
  minutes: number;
  sound: AmbientSound;
  /** 0..1 */
  volume: number;
  hideToolbar: boolean;
  hideTimer: boolean;
  hideProgress: boolean;
  hideAmbience: boolean;
  muteAlerts: boolean;
  fullscreen: boolean;
  keepAwake: boolean;
}

export interface ReaderPrefs {
  surface: ReaderSurface;
  fontSize: number;
  lineHeight: number;
  font: ReaderFont;
  width: ReaderWidth;
  focus: FocusConfig;
}

export const SURFACE_LABELS: Record<ReaderSurface, string> = {
  paper: "Paper",
  sepia: "Sepia",
  night: "Night",
  black: "Onyx",
};

export const SOUND_LABELS: Record<AmbientSound, string> = {
  off: "Off",
  rain: "Rain",
  forest: "Forest",
  cafe: "Café",
  pad: "Warm pad",
  lofi: "Lo-fi keys",
};

export const READER_SURFACES: ReaderSurface[] = ["paper", "sepia", "night", "black"];
export const READER_SOUNDS: AmbientSound[] = ["off", "rain", "forest", "cafe", "pad", "lofi"];

export const DEFAULT_FOCUS: FocusConfig = {
  minutes: 30,
  sound: "pad",
  volume: 0.35,
  hideToolbar: true,
  hideTimer: false,
  hideProgress: false,
  hideAmbience: true,
  muteAlerts: true,
  fullscreen: false,
  keepAwake: true,
};

export const DEFAULT_READER_PREFS: ReaderPrefs = {
  surface: "paper",
  fontSize: 19,
  lineHeight: 1.7,
  font: "serif",
  width: "medium",
  focus: DEFAULT_FOCUS,
};

export const FONT_SIZE_MIN = 14;
export const FONT_SIZE_MAX = 30;

const PREFS_KEY = "plannar-reader-prefs";

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function sanitizeReaderPrefs(raw: unknown): ReaderPrefs {
  const input = (raw && typeof raw === "object" ? raw : {}) as Partial<ReaderPrefs>;
  const rawFocus = (input.focus && typeof input.focus === "object" ? input.focus : {}) as Partial<FocusConfig>;
  const focus: FocusConfig = {
    minutes: Math.round(clampNumber(rawFocus.minutes, 1, 240, DEFAULT_FOCUS.minutes)),
    sound: oneOf(rawFocus.sound, READER_SOUNDS, DEFAULT_FOCUS.sound),
    volume: clampNumber(rawFocus.volume, 0, 1, DEFAULT_FOCUS.volume),
    hideToolbar: typeof rawFocus.hideToolbar === "boolean" ? rawFocus.hideToolbar : DEFAULT_FOCUS.hideToolbar,
    hideTimer: typeof rawFocus.hideTimer === "boolean" ? rawFocus.hideTimer : DEFAULT_FOCUS.hideTimer,
    hideProgress: typeof rawFocus.hideProgress === "boolean" ? rawFocus.hideProgress : DEFAULT_FOCUS.hideProgress,
    hideAmbience: typeof rawFocus.hideAmbience === "boolean" ? rawFocus.hideAmbience : DEFAULT_FOCUS.hideAmbience,
    muteAlerts: typeof rawFocus.muteAlerts === "boolean" ? rawFocus.muteAlerts : DEFAULT_FOCUS.muteAlerts,
    fullscreen: typeof rawFocus.fullscreen === "boolean" ? rawFocus.fullscreen : DEFAULT_FOCUS.fullscreen,
    keepAwake: typeof rawFocus.keepAwake === "boolean" ? rawFocus.keepAwake : DEFAULT_FOCUS.keepAwake,
  };
  return {
    surface: oneOf(input.surface, READER_SURFACES, DEFAULT_READER_PREFS.surface),
    fontSize: Math.round(clampNumber(input.fontSize, FONT_SIZE_MIN, FONT_SIZE_MAX, DEFAULT_READER_PREFS.fontSize)),
    lineHeight: clampNumber(input.lineHeight, 1.3, 2.1, DEFAULT_READER_PREFS.lineHeight),
    font: oneOf(input.font, ["serif", "sans"] as const, DEFAULT_READER_PREFS.font),
    width: oneOf(input.width, ["narrow", "medium", "wide"] as const, DEFAULT_READER_PREFS.width),
    focus,
  };
}

export function loadReaderPrefs(): ReaderPrefs {
  if (typeof window === "undefined") return DEFAULT_READER_PREFS;
  try {
    const stored = window.localStorage.getItem(PREFS_KEY);
    if (!stored) return DEFAULT_READER_PREFS;
    return sanitizeReaderPrefs(JSON.parse(stored));
  } catch {
    return DEFAULT_READER_PREFS;
  }
}

export function saveReaderPrefs(prefs: ReaderPrefs) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // storage full / private mode: preferences just won't persist
  }
}

/** Initial reader position to show before the engine reports progress. */
export function startingLocation(): ReaderLocation {
  return {};
}
