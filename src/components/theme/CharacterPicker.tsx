import { useUIStore } from "@/store";
import { cn } from "@/lib/utils";

const CHARACTER_VIBES = [
  { id: "sakura", name: "Sakura", avatar: "🌸", desc: "Soft pinks, spring energy" },
  { id: "neon", name: "Cyber", avatar: "⚡", desc: "Dark neon, late-night focus" },
  { id: "forest", name: "Nature", avatar: "🍃", desc: "Green calm, grounded" },
  { id: "lavender", name: "Dream", avatar: "✨", desc: "Purple haze, soft focus" },
  { id: "night", name: "Moon", avatar: "🌙", desc: "Deep dark, midnight" },
];

export function CharacterPicker() {
  const { theme, setTheme } = useUIStore();

  // Vibe ids match theme preset ids (sakura, neon, forest, lavender, night),
  // so the active tile always mirrors the live preset.
  const activeVibe = CHARACTER_VIBES.find((v) => v.id === theme);

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3 sm:grid-cols-5">
        {CHARACTER_VIBES.map((vibe) => {
          const active = activeVibe?.id === vibe.id;
          return (
            <button
              key={vibe.id}
              type="button"
              aria-pressed={active}
              onClick={() => setTheme(vibe.id)}
              className={cn(
                "panel panel-hover flex flex-col items-center gap-2 p-3",
                active && "tint-accent tint-accent-border ring-accent-soft"
              )}
            >
              <span className="icon-tile !h-11 !w-11 !rounded-2xl text-2xl">{vibe.avatar}</span>
              <span className={cn("text-xs font-semibold", active ? "text-accent" : "text-muted")}>
                {vibe.name}
              </span>
            </button>
          );
        })}
      </div>
      {activeVibe && (
        <div className="panel flex items-center gap-2.5 p-3 text-xs text-muted">
          <span className="text-base" aria-hidden="true">{activeVibe.avatar}</span>
          <span>
            <span className="font-semibold text-ink">{activeVibe.name}:</span> {activeVibe.desc}
          </span>
        </div>
      )}
    </div>
  );
}
