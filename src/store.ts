import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  DEFAULT_THEME,
  THEME_PRESETS,
  getPresetById,
  applyThemeToRoot,
  PLThemeColors,
} from "@/lib/theme";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";
import { themeAudio } from "@/lib/themeAudio";

export { THEME_PRESETS, getPresetById, DEFAULT_THEME };
export type { PLThemeColors };

export interface UIState {
  sidebarOpen: boolean;
  focusMode: boolean;
  /** Draws the per-theme animated backdrop (petals, code rain, stars…). */
  ambientMotion: boolean;
  /** Plays each theme's own soundscape while it is active. */
  themeSound: boolean;
  // Theme
  theme: string;
  customColors: PLThemeColors | null;
  characterId: string | null;
  accentColor: string;
  setSidebarOpen: (open: boolean) => void;
  toggleFocusMode: () => void;
  setAmbientMotion: (on: boolean) => void;
  setThemeSound: (on: boolean) => void;
  // Theme actions
  setTheme: (themeId: string) => void;
  setCustomColor: (key: keyof PLThemeColors, value: string) => void;
  setAccentColor: (color: string) => void;
  resetColors: () => void;
  setCharacter: (characterId: string | null) => void;
  // Computed
  activeColors: () => PLThemeColors;
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      sidebarOpen: true,
      focusMode: false,
      ambientMotion: true,
      themeSound: true,
      theme: "paper",
      customColors: null,
      characterId: null,
      accentColor: "#D97706",

      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleFocusMode: () => set((state) => ({ focusMode: !state.focusMode })),
      setAmbientMotion: (on) => set({ ambientMotion: on }),
      setThemeSound: (on) => {
        set({ themeSound: on });
        themeAudio.setEnabled(on);
        if (on) successToast("Theme sounds on. Every theme plays its own soundscape.");
        else successToast("Theme sounds off. Themes stay silent.");
      },

      setTheme: (themeId) => {
        const preset = getPresetById(themeId);
        set({ theme: themeId, customColors: null, characterId: preset?.character ?? null });
        if (preset) {
          applyThemeToRoot(preset.colors);
          set({ accentColor: preset.colors.accent });
          // Start inside the click gesture so the new theme's sound begins right away.
          themeAudio.setTheme(themeId);
          successToast(`Theme changed to ${preset.name}.`);
          haptic("tap");
        }
      },

      setCustomColor: (key, value) => {
        const current = get().activeColors();
        const next = { ...current, [key]: value };
        set({ customColors: next, characterId: null });
        applyThemeToRoot(next);
        if (key === "accent") set({ accentColor: value });
      },

      setAccentColor: (color) => {
        const current = get().activeColors();
        const next = { ...current, accent: color, accentHover: color };
        set({ customColors: next, accentColor: color, characterId: null });
        applyThemeToRoot(next);
      },

      resetColors: () => {
        const preset = getPresetById(get().theme);
        set({ customColors: null, characterId: preset?.character ?? null });
        if (preset) {
          applyThemeToRoot(preset.colors);
          set({ accentColor: preset.colors.accent });
          successToast("Colors reset to the preset.");
          haptic("light");
        }
      },

      setCharacter: (characterId) => {
        set({ characterId });
      },

      activeColors: () => {
        const { theme, customColors } = get();
        if (customColors) return customColors;
        const preset = getPresetById(theme);
        return preset ? preset.colors : DEFAULT_THEME;
      },
    }),
    {
      name: "plannar-ui",
      partialize: (state) => ({
        theme: state.theme,
        customColors: state.customColors,
        characterId: state.characterId,
        accentColor: state.accentColor,
        sidebarOpen: state.sidebarOpen,
        ambientMotion: state.ambientMotion,
        themeSound: state.themeSound,
      }),
    }
  )
);

// Initialize theme on load
if (typeof window !== "undefined") {
  const stored = localStorage.getItem("plannar-ui");
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      const state = parsed.state || parsed;
      if (state.theme) {
        const preset = getPresetById(state.theme);
        const colors = state.customColors ?? preset?.colors ?? DEFAULT_THEME;
        applyThemeToRoot(colors);
      }
    } catch {
      // ignore parse errors
    }
  } else {
    applyThemeToRoot(DEFAULT_THEME);
  }
}
