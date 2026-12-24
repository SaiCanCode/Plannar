import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { subscribeToasts, dismissToast, type ToastItem, type ToastKind } from "@/lib/toasts";
import { cn } from "@/lib/utils";

const ICONS: Record<ToastKind, React.ElementType> = {
  success: CheckCircle2,
  info: Info,
  error: AlertCircle,
};

const ICON_COLOR: Record<ToastKind, string> = {
  success: "text-success",
  info: "text-accent",
  error: "text-danger",
};

const TINT: Record<ToastKind, string> = {
  success: "tint-success tint-success-border-soft",
  info: "border-border",
  error: "tint-danger tint-danger-border",
};

/**
 * Fixed toast stack rendered once, app-wide (browser, PWA and APK).
 * Sits above the speed dial and reader overlays; never intercepts taps
 * except on itself.
 */
export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => subscribeToasts(setItems), []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+0.75rem)] z-[80] flex flex-col items-center gap-2 px-4"
    >
      {items.map((item) => {
        const Icon = ICONS[item.kind];
        return (
          <div
            key={item.id}
            role="status"
            onClick={() => dismissToast(item.id)}
            className={cn(
              "pl-toast pointer-events-auto flex w-full max-w-sm cursor-pointer items-start gap-2.5 rounded-2xl border px-3.5 py-3",
              "backdrop-blur-md",
              TINT[item.kind]
            )}
            style={{
              backgroundColor: "color-mix(in srgb, var(--pl-surface) 92%, transparent)",
              boxShadow:
                "inset 0 1px 0 color-mix(in srgb, #ffffff 45%, var(--pl-surface)), 0 14px 28px -14px rgba(0,0,0,0.4)",
            }}
          >
            <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", ICON_COLOR[item.kind])} strokeWidth={2.2} />
            <p className="min-w-0 flex-1 whitespace-pre-line break-words text-[13px] font-medium leading-snug text-ink">
              {item.message}
            </p>
            <button
              type="button"
              aria-label="Dismiss notification"
              className="-mr-1 -mt-1 shrink-0 rounded-lg p-1 text-muted transition-colors hover:text-ink"
              onClick={(e) => {
                e.stopPropagation();
                dismissToast(item.id);
              }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
