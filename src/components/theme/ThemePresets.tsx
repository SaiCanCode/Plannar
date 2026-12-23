import { THEME_PRESETS, useUIStore } from "@/store";
import { cn } from "@/lib/utils";

export function ThemePresets() {
  const { theme, setTheme } = useUIStore();

  return (
    <div className="grid grid-cols-1 gap-2.5 min-[400px]:grid-cols-2 sm:grid-cols-3">
      {THEME_PRESETS.map((preset) => {
        const active = theme === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            aria-pressed={active}
            onClick={() => setTheme(preset.id)}
            className={cn(
              "panel panel-hover flex items-center gap-2.5 p-2.5 text-left",
              active && "tint-accent tint-accent-border ring-accent-soft"
            )}
          >
            <span
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: preset.colors.background,
                borderColor: preset.colors.border,
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25), inset 0 -2px 0 rgba(0,0,0,0.12), 0 4px 8px -4px rgba(0,0,0,0.4)",
              }}
            >
              <span
                className="h-4 w-4 rounded-full"
                style={{
                  backgroundColor: preset.colors.accent,
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -2px 0 rgba(0,0,0,0.22), 0 2px 4px -1px rgba(0,0,0,0.3)",
                }}
              />
              {preset.avatar && (
                <span className="absolute -right-1 -top-1 text-[11px] leading-none" aria-hidden="true">
                  {preset.avatar}
                </span>
              )}
            </span>
            <span className="min-w-0">
              <span className={cn("block truncate text-[13px] font-semibold leading-5", active ? "text-accent" : "text-ink")}>
                {preset.name}
              </span>
              <span className="block truncate text-[11px] text-muted">
                {preset.character ? `${preset.character} vibe` : "Classic"}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
