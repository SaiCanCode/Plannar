import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { useUIStore } from "@/store";
import { themeAudio } from "@/lib/themeAudio";
import {
  DEFAULT_THEME,
  getPresetById,
  applyThemeToRoot,
} from "@/lib/theme";

/** True when a #RRGGBB background needs light status-bar text. */
function isDarkBackground(hex: string): boolean {
  const raw = hex.replace("#", "");
  if (raw.length < 6) return false;
  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

export function ThemeInitializer() {
  const { theme, customColors, themeSound } = useUIStore();

  useEffect(() => {
    const colors = customColors ?? getPresetById(theme)?.colors ?? DEFAULT_THEME;
    applyThemeToRoot(colors);
  }, [theme, customColors]);

  /* In the native (Capacitor) shell, keep the system status-bar icons legible
     on both light and dark themes. No-op in the browser/PWA. */
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const colors = customColors ?? getPresetById(theme)?.colors ?? DEFAULT_THEME;
    const dark = isDarkBackground(colors.background);
    StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
  }, [theme, customColors]);

  /* The Dune theme hums with its desert soundscape while active.
     Opt-out lives in Settings -> Colors -> Theme sounds. */
  useEffect(() => {
    themeAudio.setEnabled(themeSound);
    themeAudio.setTheme(theme);
  }, [theme, themeSound]);

  return null;
}
