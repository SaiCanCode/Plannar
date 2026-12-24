export interface PLThemeColors {
  background: string;
  surface: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentHover: string;
  border: string;
  success: string;
  danger: string;
}

export interface PLThemePreset {
  id: string;
  name: string;
  character?: string; // anime/character vibe name
  avatar?: string; // emoji or icon representation
  colors: PLThemeColors;
}

export const DEFAULT_THEME: PLThemeColors = {
  background: "#FAF9F6",
  surface: "#FFFFFF",
  textPrimary: "#1A1A1A",
  textSecondary: "#666666",
  accent: "#D97706",
  accentHover: "#B45309",
  border: "#E7E5E4",
  success: "#16A34A",
  danger: "#DC2626",
};

export const THEME_PRESETS: PLThemePreset[] = [
  {
    id: "paper",
    name: "Paper",
    colors: {
      background: "#FAF9F6",
      surface: "#FFFFFF",
      textPrimary: "#1A1A1A",
      textSecondary: "#666666",
      accent: "#D97706",
      accentHover: "#B45309",
      border: "#E7E5E4",
      success: "#16A34A",
      danger: "#DC2626",
    },
  },
  {
    id: "slate",
    name: "Slate",
    colors: {
      background: "#F1F5F9",
      surface: "#FFFFFF",
      textPrimary: "#0F172A",
      textSecondary: "#64748B",
      accent: "#2563EB",
      accentHover: "#1D4ED8",
      border: "#CBD5E1",
      success: "#059669",
      danger: "#DC2626",
    },
  },
  {
    id: "sage",
    name: "Sage",
    colors: {
      background: "#F0F4F0",
      surface: "#FFFFFF",
      textPrimary: "#14532D",
      textSecondary: "#4D7C4F",
      accent: "#15803D",
      accentHover: "#14532D",
      border: "#CCE7D6",
      success: "#15803D",
      danger: "#B91C1C",
    },
  },
  {
    id: "dune",
    name: "Dune",
    colors: {
      background: "#F4F1EA",
      surface: "#FFFFFF",
      textPrimary: "#3E2723",
      textSecondary: "#8D6E63",
      accent: "#B45309",
      accentHover: "#92400E",
      border: "#D7CCC8",
      success: "#79704E",
      danger: "#8D3B2E",
    },
  },
  {
    id: "night",
    name: "Night",
    character: "Moon",
    avatar: "🌙",
    colors: {
      background: "#0F172A",
      surface: "#1E293B",
      textPrimary: "#F8FAFC",
      textSecondary: "#94A3B8",
      accent: "#38BDF8",
      accentHover: "#0EA5E9",
      border: "#334155",
      success: "#34D399",
      danger: "#FB7185",
    },
  },
  {
    id: "sakura",
    name: "Sakura",
    character: "Spring",
    avatar: "🌸",
    colors: {
      background: "#FFF1F2",
      surface: "#FFFFFF",
      textPrimary: "#881337",
      textSecondary: "#C026D3",
      accent: "#EC4899",
      accentHover: "#DB2777",
      border: "#FCE7F3",
      success: "#BE185D",
      danger: "#9D174D",
    },
  },
  {
    id: "neon",
    name: "Neon",
    character: "Cyber",
    avatar: "⚡",
    colors: {
      background: "#0B0F19",
      surface: "#151B2A",
      textPrimary: "#F0FDF4",
      textSecondary: "#67E8F9",
      accent: "#22D3EE",
      accentHover: "#0891B2",
      border: "#1E293B",
      success: "#22D3EE",
      danger: "#F472B6",
    },
  },
  {
    id: "forest",
    name: "Forest",
    character: "Nature",
    avatar: "🍃",
    colors: {
      background: "#F0FDF4",
      surface: "#FFFFFF",
      textPrimary: "#14532D",
      textSecondary: "#3F6212",
      accent: "#15803D",
      accentHover: "#14532D",
      border: "#BBF7D0",
      success: "#166534",
      danger: "#DC2626",
    },
  },
  {
    id: "lavender",
    name: "Lavender",
    character: "Dream",
    avatar: "✨",
    colors: {
      background: "#F5F3FF",
      surface: "#FFFFFF",
      textPrimary: "#4C1D95",
      textSecondary: "#6D28D9",
      accent: "#7C3AED",
      accentHover: "#6D28D9",
      border: "#E9D5FF",
      success: "#4F46E5",
      danger: "#C026D3",
    },
  },
];

export function getPresetById(id: string): PLThemePreset | undefined {
  return THEME_PRESETS.find((p) => p.id === id);
}

/** True when a #RRGGBB background is dark (luminance under 50%). */
export function isDarkBackground(hex: string): boolean {
  const raw = hex.replace("#", "");
  if (raw.length < 6) return false;
  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

/** True when a preset's background is dark (used by the quick theme toggle). */
export function isDarkTheme(themeId: string): boolean {
  const preset = getPresetById(themeId);
  if (!preset) return false;
  return isDarkBackground(preset.colors.background);
}

export function applyThemeToRoot(colors: PLThemeColors) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--pl-bg", colors.background);
  root.style.setProperty("--pl-surface", colors.surface);
  root.style.setProperty("--pl-text", colors.textPrimary);
  root.style.setProperty("--pl-text-muted", colors.textSecondary);
  root.style.setProperty("--pl-accent", colors.accent);
  root.style.setProperty("--pl-accent-hover", colors.accentHover);
  root.style.setProperty("--pl-border", colors.border);
  root.style.setProperty("--pl-success", colors.success);
  root.style.setProperty("--pl-danger", colors.danger);
  /* Keep the OS title bar / status bar in step with the active theme (browser,
     installed PWA and — via the meta fallback set here — every re-render). */
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", colors.background);
  /* Native form controls, scrollbars and Android keyboard follow color-scheme,
     so a Night/Neon theme doesn't leave white inputs behind. */
  root.style.colorScheme = isDarkBackground(colors.background) ? "dark" : "light";
}
