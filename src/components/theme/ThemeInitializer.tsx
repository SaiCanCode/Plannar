import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { useUIStore } from "@/store";
import { themeAudio } from "@/lib/themeAudio";
import {
  DEFAULT_THEME,
  getPresetById,
  applyThemeToRoot,
  isDarkBackground,
} from "@/lib/theme";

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
