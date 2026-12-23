"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ComponentType, SVGProps } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Moon, Sun } from "lucide-react";
import { NAV_ITEMS } from "@/lib/nav";
import { useQuickThemeToggle } from "./Sidebar";
import { useAuth } from "@/hooks/useAuth";
import { useIsPhone } from "@/lib/device";
import { cn } from "@/lib/utils";

/** Light haptic tap via the Vibration API (silent no-op if unsupported). */
const haptic = (ms = 10) => {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // ignore
    }
  }
};

const ORBIT_RADIUS = 118;
const HUB_SIZE = 72;
const ITEM_SIZE = 46;

interface OrbitItem {
  key: string;
  name: string; // full name for aria-label
  label: string; // short pill shown under the icon
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  to?: string;
  action?: "theme" | "logout";
  danger?: boolean;
}

/**
 * Rotary speed dial.
 *
 * The corner FAB shows the icon of the screen you're on. Tap it and the dial
 * opens: every other destination orbits the hub in a circle, and you roll the
 * ring with a swipe (like an old rotary phone) until the icon you want sits
 * under the selector tick at the top — then tap it. Tapping the hub or the
 * backdrop closes the dial.
 */
export function MobileSpeedDial() {
  const { logOut } = useAuth();
  const { dark, toggle } = useQuickThemeToggle();
  const location = useLocation();
  const navigate = useNavigate();
  const isPhone = useIsPhone();

  const [open, setOpen] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [dragging, setDragging] = useState(false);

  const dialRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const movedRef = useRef(0);
  const lastAngleRef = useRef(0);
  const prevFocusedRef = useRef(-1);

  /* Which screen the user is on — the hub mirrors it. */
  const currentItem = NAV_ITEMS.find((item) =>
    item.to === "/" ? location.pathname === "/" : location.pathname === item.to
  );
  const CurrentIcon = currentItem?.icon ?? LayoutDashboard;

  const items: OrbitItem[] = [
    ...NAV_ITEMS.map((n) => ({ key: n.name, name: n.name, label: n.short, icon: n.icon, to: n.to })),
    {
      key: "theme",
      name: dark ? "Switch to light theme" : "Switch to dark theme",
      label: dark ? "Light" : "Dark",
      icon: dark ? Sun : Moon,
      action: "theme",
    },
    { key: "logout", name: "Log out", label: "Log out", icon: LogOut, action: "logout", danger: true },
  ];
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const N = items.length;
  const step = 360 / N;
  /* The item sitting under the selector tick (12 o'clock) right now. */
  const focusedIndex = ((-Math.round(rotation / step)) % N + N) % N;

  const close = useCallback(() => {
    setOpen(false);
    haptic(8);
  }, []);

  /* Rotary click: haptic tick every time the ring settles on a new slot. */
  useEffect(() => {
    if (!open) {
      prevFocusedRef.current = -1;
      return;
    }
    if (prevFocusedRef.current !== -1 && prevFocusedRef.current !== focusedIndex) {
      haptic(6);
    }
    prevFocusedRef.current = focusedIndex;
  }, [focusedIndex, open]);

  /* Keyboard: Escape closes, arrows roll the dial, Enter activates the slot. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        setRotation((r) => Math.round(r / step) * step + step);
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        setRotation((r) => Math.round(r / step) * step - step);
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        const item = itemsRef.current[focusedIndex];
        if (!item) return;
        e.preventDefault();
        haptic(12);
        if (item.action === "theme") toggle();
        else if (item.action === "logout") logOut();
        else if (item.to) navigate(item.to);
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, focusedIndex, step, close, toggle, logOut, navigate]);

  /* System check: the dial is phone-only — desktops/tablets use the side rail. */
  if (!isPhone) return null;

  const angleOf = (clientX: number, clientY: number) => {
    const rect = dialRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  /* Roll the ring: pointer angle around the hub drives the rotation directly. */
  const startDrag = (e: React.PointerEvent) => {
    if (draggingRef.current) return;
    draggingRef.current = true;
    movedRef.current = 0;
    lastAngleRef.current = angleOf(e.clientX, e.clientY);
    setDragging(true);

    const onMove = (ev: PointerEvent) => {
      const a = angleOf(ev.clientX, ev.clientY);
      let delta = a - lastAngleRef.current;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      lastAngleRef.current = a;
      movedRef.current += Math.abs(delta);
      setRotation((r) => r + delta);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      draggingRef.current = false;
      setDragging(false);
      if (movedRef.current <= 6) {
        close(); // a plain tap on the dial or backdrop closes it
        return;
      }
      haptic(8);
      // Snap the nearest icon under the selector tick.
      setRotation((r) => Math.round(r / step) * step);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const activate = (item: OrbitItem) => {
    if (movedRef.current > 6) return; // it was a roll, not a tap
    haptic(12);
    if (item.action === "theme") toggle();
    else if (item.action === "logout") logOut();
    else if (item.to) navigate(item.to);
    close();
  };

  const dialSize = ORBIT_RADIUS * 2 + 104;

  return (
    <>
      {/* Corner trigger — always shows the icon of the screen you're on. */}
      <button
        data-testid="mobile-fab"
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
          haptic(12);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Open ${currentItem?.name ?? "menu"}`}
        className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-border bg-accent text-white md:hidden"
        style={{
          boxShadow:
            "0 8px 16px -6px color-mix(in srgb, var(--pl-accent) 55%, transparent), 0 3px 6px -3px rgba(0, 0, 0, 0.3)",
        }}
      >
        <CurrentIcon className="h-6 w-6" />
      </button>

      {/* Rotary dial overlay */}
      <div
        data-testid="speed-dial-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="Speed dial"
        className="fixed inset-0 z-50 flex items-center justify-center"
        style={{
          background: "color-mix(in srgb, #000 52%, transparent)",
          backdropFilter: "blur(3px)",
          WebkitBackdropFilter: "blur(3px)",
          opacity: open ? 1 : 0,
          pointerEvents: (open ? "auto" : "none") as React.CSSProperties["pointerEvents"],
          transition: "opacity 200ms ease",
          touchAction: "none",
          userSelect: "none",
          WebkitUserSelect: "none",
          overscrollBehavior: "contain",
        }}
        onPointerDown={startDrag}
      >
        <div
          ref={dialRef}
          data-testid="speed-dial-dial"
          className="relative"
          style={{
            width: dialSize,
            height: dialSize,
            transform: open ? "scale(1)" : "scale(0.7)",
            transition: dragging ? "none" : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {/* Rotary track */}
          <div
            className="absolute inset-5 rounded-full border-2 border-dashed"
            style={{ borderColor: "color-mix(in srgb, var(--pl-accent) 42%, transparent)" }}
          />

          {/* Orbiting destinations — roll until yours is under the tick. */}
          {items.map((item, i) => {
            const angle = -90 + i * step + rotation;
            const rad = (angle * Math.PI) / 180;
            const x = Math.cos(rad) * ORBIT_RADIUS;
            const y = Math.sin(rad) * ORBIT_RADIUS;
            const focused = i === focusedIndex;
            const Icon = item.icon;
            const isCurrent =
              item.to != null &&
              (item.to === "/" ? location.pathname === "/" : location.pathname === item.to);
            return (
              <button
                key={item.key}
                type="button"
                data-orbit-item
                data-orbit-focused={focused ? "true" : undefined}
                onClick={() => activate(item)}
                aria-label={item.name}
                className="absolute left-1/2 top-1/2 flex flex-col items-center gap-1"
                style={{
                  transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${
                    open ? (focused ? 1.14 : 1) : 0.3
                  })`,
                  opacity: open ? 1 : 0,
                  pointerEvents: (open ? "auto" : "none") as React.CSSProperties["pointerEvents"],
                  transition: dragging
                    ? "none"
                    : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease",
                }}
              >
                <span
                  className={cn(
                    "flex items-center justify-center rounded-full border shadow-lg transition-colors",
                    focused
                      ? "border-transparent bg-accent text-white"
                      : "border-border bg-surface text-ink",
                    item.danger && !focused && "text-danger",
                    isCurrent && !focused && "ring-2 ring-accent"
                  )}
                  style={{
                    width: ITEM_SIZE,
                    height: ITEM_SIZE,
                    boxShadow: focused
                      ? "0 8px 18px -6px color-mix(in srgb, var(--pl-accent) 70%, transparent)"
                      : undefined,
                  }}
                >
                  <Icon className="h-5 w-5" strokeWidth={2.2} />
                </span>
                <span
                  className={cn(
                    "whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] leading-none",
                    focused ? "bg-accent text-white" : "bg-surface text-muted"
                  )}
                >
                  {item.label}
                </span>
              </button>
            );
          })}

          {/* Selector tick at 12 o'clock. */}
          <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
            <span
              className="block h-2.5 w-2.5 rotate-45 border-r-2 border-t-2"
              style={{ borderColor: "var(--pl-accent)" }}
            />
          </div>

          {/* Center hub — the screen you're on, exactly as the FAB shows it. */}
          <button
            type="button"
            data-testid="speed-dial-hub"
            onClick={close}
            aria-label="Close speed dial"
            className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 border-white/30 bg-accent text-white"
            style={{
              width: HUB_SIZE,
              height: HUB_SIZE,
              boxShadow:
                "0 10px 24px -8px color-mix(in srgb, var(--pl-accent) 65%, transparent), 0 4px 8px -3px rgba(0, 0, 0, 0.35)",
            }}
          >
            <CurrentIcon className="h-7 w-7" strokeWidth={2.2} />
            <span className="mt-0.5 text-[8px] font-bold uppercase tracking-[0.14em] leading-none opacity-90">
              {currentItem?.short ?? "Here"}
            </span>
          </button>
        </div>
      </div>
    </>
  );
}

export default MobileSpeedDial;
