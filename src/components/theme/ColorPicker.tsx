import { Palette, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { useUIStore, type PLThemeColors } from "@/store";

type ColorKey = keyof PLThemeColors;

const COLOR_FIELDS: { key: ColorKey; label: string }[] = [
  { key: "background", label: "Background" },
  { key: "surface", label: "Surface (cards)" },
  { key: "textPrimary", label: "Primary text" },
  { key: "textSecondary", label: "Muted text" },
  { key: "accent", label: "Accent (buttons, progress)" },
  { key: "border", label: "Borders" },
  { key: "success", label: "Success (done)" },
  { key: "danger", label: "Danger (delete)" },
];

export function ColorPicker() {
  const { activeColors, setCustomColor, resetColors } = useUIStore();
  const colors = activeColors();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="icon-tile icon-tile-soft">
            <Palette className="h-4 w-4" />
          </span>
          <div>
            <CardTitle>Custom colors</CardTitle>
            <CardDescription>Every color on screen is yours. Pick any hex — depth effects adapt automatically.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {COLOR_FIELDS.map((field) => {
          const value = colors[field.key];
          return (
            <div key={field.key} className="panel flex items-center justify-between gap-4 p-3">
              <span className="text-sm font-medium text-ink">{field.label}</span>
              <div className="flex items-center gap-2">
                <span
                  className="h-8 w-8 rounded-lg border border-border"
                  style={{
                    backgroundColor: value,
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.3), inset 0 -2px 0 rgba(0,0,0,0.15), 0 3px 6px -3px rgba(0,0,0,0.35)",
                  }}
                />
                <input
                  type="color"
                  aria-label={`Pick ${field.label.toLowerCase()} color`}
                  value={value}
                  onChange={(e) => setCustomColor(field.key, e.target.value)}
                  className="h-9 w-9 cursor-pointer rounded-full border-0 bg-transparent"
                />
              </div>
            </div>
          );
        })}
        <div className="flex gap-2 pt-2">
          <Button type="button" variant="ghost" size="md" onClick={resetColors} className="w-full">
            <RotateCcw className="h-4 w-4" />
            Reset to preset
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
