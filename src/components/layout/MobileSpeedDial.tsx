"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ComponentType, SVGProps } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Moon, Sun } from "lucide-react";
import { NAV_ITEMS } from "@/lib/nav";
import { useQuickThemeToggle } from "./Sidebar";
import { useAuth } from "@/hooks/useAuth";
import { useIsPhone } from "@/lib/device";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

/* ── Corner-fan geometry (all in CSS px, y grows downward) ─────
 * The hub (close button) sits exactly where the FAB is — the bottom-right
 * corner. Destinations fan out from that point into the upper-left quadrant,
 * so the whole cluster hugs the corner instead of floating mid-screen.
 * Swiping rotates a virtual ring: icons glide along the fan arc, one fades
 * out past the top end while another fades in at the left end.          */
const FAN_RADIUS = 160; // distance from hub centre to icon centres
const ITEM_SIZE = 44;
const HUB_SIZE = 56; // same size/spot as the FAB, so it feels like a morph
const FAN_START_DEG = 180; // due left of the hub
const FAN_END_DEG = 274; // just shy of straight up
const PILL_OFFSET = 40; // label pill sits this far beyond its icon, radially
const VISIBLE_COUNT = 6; // of 11 destinations — half the ring at once
const WINDOW_OFFSET = 3; // focused item sits in the middle of the window
const FADE_ZONE = 0.5; // slots of cross-fade at each end of the fan
const TAP_SLOP = 10; // px of finger travel before a press becomes a drag

interface OrbitItem {
  key: string;
  name: string; // full name for aria-label
  label: string; // short pill shown beside the icon
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  to?: string;
  action?: "theme" | "logout";
  danger?: boolean;
}

/** Donut-sector backdrop tracing the fan arc (like a shaded quarter-ring). */
const SECTOR_R1 = FAN_RADIUS - 40;
const SECTOR_R2 = FAN_RADIUS + 28;
const SECTOR_EXTENT = SECTOR_R2 + 6;
const fanSectorPath = (() => {
  const a1 = (FAN_START_DEG * Math.PI) / 180;
  const a2 = (FAN_END_DEG * Math.PI) / 180;
  const pt = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
  return (
    `M ${pt(SECTOR_R1, a1)} A ${SECTOR_R1} ${SECTOR_R1} 0 0 1 ${pt(SECTOR_R1, a2)}` +
    ` L ${pt(SECTOR_R2, a2)} A ${SECTOR_R2} ${SECTOR_R2} 0 0 0 ${pt(SECTOR_R2, a1)} Z`
  );
})();

/**
 * Corner fan speed dial — phone only, anchored to the bottom-right corner.
 *
 * Reveal behaviour
 * ----------------
 * The hub (the close button) stays pinned at the FAB position. Six of the
 * eleven destinations are visible at once, fanned across the upper-left
 * quadrant of the hub. Swiping rolls a virtual ring: every icon glides along
 * the arc, the one at the top end cross-fades out, and the next one cross-fades
 * in at the left end. Hidden icons are scaled to zero and untappable.
 *
 * Closing: tap the hub, tap the dimmed backdrop, or press Escape.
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
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);

  /* A tap is dispatched from pointerup directly (see startDrag). Swallow the
     browser's follow-up synthetic click so it cannot activate twice or leak
     through to the page underneath after the dial closes. */
  const suppressNextClick = useCallback(() => {
    suppressClickRef.current = true;
    if (suppressTimerRef.current != null) window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, 400);
  }, []);

  useEffect(
    () => () => {
      if (suppressTimerRef.current != null) window.clearTimeout(suppressTimerRef.current);
    },
    []
  );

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
  const step = 360 / N; // degrees of finger-rotation per destination slot
  const SLOT_STEP = (FAN_END_DEG - FAN_START_DEG) / (VISIBLE_COUNT - 1);
  /* The item currently focused (haptics, keyboard Enter, highlight). */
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

  /* Angle of the pointer around the hub — the fan's pivot point. */
  const angleOf = (clientX: number, clientY: number) => {
    const rect = dialRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  /* Roll the ring: pointer angle around the hub drives the rotation directly.
     Taps are resolved on pointerup instead of waiting for a click, because
     closing the overlay on touch can swallow the button's click event. */
  const startDrag = (e: React.PointerEvent) => {
    if (draggingRef.current || !e.isPrimary) return;
    draggingRef.current = true;
    movedRef.current = 0;
    lastAngleRef.current = angleOf(e.clientX, e.clientY);
    setDragging(true);

    const startX = e.clientX;
    const startY = e.clientY;
    const target = e.target as Element | null;
    const itemKey = target?.closest?.<HTMLElement>("[data-orbit-item]")?.dataset.orbitKey ?? null;

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };

    const onMove = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (dist > movedRef.current) movedRef.current = dist;

      const a = angleOf(ev.clientX, ev.clientY);
      let delta = a - lastAngleRef.current;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      lastAngleRef.current = a;
      // Ignore finger jitter until the press clears the tap slop.
      if (movedRef.current <= TAP_SLOP) return;
      setRotation((r) => r + delta);
    };

    const onUp = () => {
      cleanup();
      draggingRef.current = false;
      setDragging(false);

      if (movedRef.current <= TAP_SLOP) {
        const item = itemKey ? itemsRef.current.find((it) => it.key === itemKey) : null;
        if (item) {
          suppressNextClick();
          activate(item);
          return;
        }
        suppressNextClick();
        close(); // plain tap on the hub or backdrop closes the dial
        return;
      }

      haptic(8);
      suppressNextClick(); // a swipe must never turn into a button click
      // Snap the ring to the nearest slot so the fan settles cleanly.
      setRotation((r) => Math.round(r / step) * step);
    };

    const onCancel = () => {
      cleanup();
      draggingRef.current = false;
      setDragging(false);
      setRotation((r) => Math.round(r / step) * step);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  const activate = (item: OrbitItem) => {
    haptic(12);
    if (item.action === "theme") toggle();
    else if (item.action === "logout") logOut();
    else if (item.to) navigate(item.to);
    close();
  };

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

      {/* Corner-fan overlay — everything radiates from the bottom-right hub. */}
      <div
        data-testid="speed-dial-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="Speed dial"
        className="fixed inset-0 z-50"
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
        {/* 56×56 anchor sitting exactly on the FAB spot; its centre is the fan
            pivot, and the scale animation folds the fan back into the corner. */}
        <div
          ref={dialRef}
          data-testid="speed-dial-dial"
          className="absolute bottom-6 right-6 h-14 w-14"
          style={{
            transform: open ? "scale(1)" : "scale(0.72)",
            transition: dragging
              ? "none"
              : "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {/* Shaded sector tracing the fan arc behind the icons. */}
          <svg
            className="pointer-events-none absolute"
            width={SECTOR_EXTENT * 2}
            height={SECTOR_EXTENT * 2}
            viewBox={`${-SECTOR_EXTENT} ${-SECTOR_EXTENT} ${SECTOR_EXTENT * 2} ${SECTOR_EXTENT * 2}`}
            style={{
              left: HUB_SIZE / 2 - SECTOR_EXTENT,
              top: HUB_SIZE / 2 - SECTOR_EXTENT,
            }}
            aria-hidden="true"
          >
            <path
              d={fanSectorPath}
              fill="color-mix(in srgb, var(--pl-accent) 10%, transparent)"
              stroke="color-mix(in srgb, var(--pl-accent) 20%, transparent)"
              strokeWidth="1"
            />
          </svg>

          {/* Fanned destinations — half visible, sliding window on swipe. */}
          {items.map((item, i) => {
            /* Position on the virtual ring, relative to the sliding window. */
            const u = ((i + rotation / step + WINDOW_OFFSET) % N + N) % N;
            const thetaDeg =
              u < VISIBLE_COUNT
                ? FAN_START_DEG + u * SLOT_STEP // gliding along the arc
                : u < N - FADE_ZONE
                  ? FAN_START_DEG + VISIBLE_COUNT * SLOT_STEP // parked, hidden
                  : FAN_START_DEG + (u - N) * SLOT_STEP; // approaching slot 0
            const opacity =
              u < VISIBLE_COUNT - FADE_ZONE
                ? 1
                : u < VISIBLE_COUNT
                  ? (VISIBLE_COUNT - u) / FADE_ZONE
                  : u < N - FADE_ZONE
                    ? 0
                    : (u - (N - FADE_ZONE)) / FADE_ZONE;
            const shown = opacity > 0.995;
            const rad = (thetaDeg * Math.PI) / 180;
            const x = Math.cos(rad) * FAN_RADIUS;
            const y = Math.sin(rad) * FAN_RADIUS;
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
                data-orbit-key={item.key}
                data-orbit-focused={focused ? "true" : undefined}
                onClick={(e) => {
                  // Taps are already handled on pointerup; this is the keyboard
                  // / accessibility path (and a fallback if no pointer ran).
                  if (suppressClickRef.current) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                  }
                  activate(item);
                }}
                aria-label={item.name}
                tabIndex={shown && open ? 0 : -1}
                aria-hidden={!shown || undefined}
                className="absolute left-1/2 top-1/2 block"
                style={{
                  width: ITEM_SIZE,
                  height: ITEM_SIZE,
                  // Hidden icons stay full-size while dragging so the ring can
                  // cross-fade them; the snap on release settles them to zero.
                  transform: `translate(calc(-50% + ${x.toFixed(2)}px), calc(-50% + ${y.toFixed(2)}px)) scale(${shown || dragging ? 1 : 0.001})`,
                  opacity: open ? opacity : 0,
                  pointerEvents: (shown && open ? "auto" : "none") as React.CSSProperties["pointerEvents"],
                  transition: dragging
                    ? "opacity 150ms ease"
                    : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease",
                }}
              >
                <span
                  className={cn(
                    "absolute inset-0 flex items-center justify-center rounded-full border shadow-lg",
                    focused
                      ? "border-transparent bg-accent text-white"
                      : "border-border bg-surface text-ink",
                    item.danger && !focused && "text-danger",
                    isCurrent && !focused && "ring-2 ring-accent"
                  )}
                  style={{
                    transform: focused ? "scale(1.12)" : "scale(1)",
                    transition:
                      "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), background-color 160ms ease, border-color 160ms ease, color 160ms ease",
                    boxShadow: focused
                      ? "0 8px 18px -6px color-mix(in srgb, var(--pl-accent) 70%, transparent)"
                      : undefined,
                  }}
                >
                  <Icon className="h-5 w-5" strokeWidth={2.2} />
                </span>
                {/* Label pill, pushed radially outward from the icon. */}
                <span
                  className={cn(
                    "absolute whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] leading-none",
                    focused ? "bg-accent text-white" : "bg-surface text-muted"
                  )}
                  style={{
                    left: `calc(50% + ${(Math.cos(rad) * PILL_OFFSET).toFixed(2)}px)`,
                    top: `calc(50% + ${(Math.sin(rad) * PILL_OFFSET).toFixed(2)}px)`,
                    transform: "translate(-50%, -50%)",
                  }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}

          {/* Hub — the close button, exactly where the FAB sits. */}
          <button
            type="button"
            data-testid="speed-dial-hub"
            onClick={() => {
              if (suppressClickRef.current) return;
              close();
            }}
            aria-label="Close speed dial"
            className="absolute inset-0 flex items-center justify-center rounded-full border-2 border-white/30 bg-accent text-white"
            style={{
              width: HUB_SIZE,
              height: HUB_SIZE,
              boxShadow:
                "0 10px 24px -8px color-mix(in srgb, var(--pl-accent) 65%, transparent), 0 4px 8px -3px rgba(0, 0, 0, 0.35)",
            }}
          >
            <CurrentIcon className="h-6 w-6" strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </>
  );
}

export default MobileSpeedDial;
