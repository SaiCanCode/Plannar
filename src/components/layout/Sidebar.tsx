import { NavLink } from "react-router-dom";
import { LogOut, Moon, Sun } from "lucide-react";
import { NAV_ITEMS } from "@/lib/nav";
import { useUIStore } from "@/store";
import { useAuth } from "@/hooks/useAuth";
import { isDarkTheme } from "@/lib/theme";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

/** Quick light/dark flip between Paper and Night (full palettes live in Settings). */
export function useQuickThemeToggle() {
  const { theme, setTheme } = useUIStore();
  const dark = isDarkTheme(theme);
  return {
    dark,
    toggle: () => setTheme(dark ? "paper" : "night"),
  };
}

export function Sidebar() {
  const { logOut } = useAuth();
  const { dark, toggle } = useQuickThemeToggle();

  return (
    <aside
      aria-label="Main navigation"
      className="side-rail fixed inset-y-0 left-0 z-40 hidden w-20 flex-col items-center py-5 md:flex"
    >
      <div
        className="brand-tile flex h-11 w-11 items-center justify-center rounded-2xl font-display text-lg font-extrabold tracking-tight text-white"
        title="PLANNAR"
      >
        P
      </div>

      <nav className="rail-nav mt-6 flex flex-1 flex-col items-center">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.name}
            to={item.to}
            end={item.to === "/"}
            aria-label={item.name}
            onClick={() => haptic("tap")}
            className={({ isActive }) => cn("side-btn group", isActive && "side-btn-active")}
          >
            <item.icon className="h-5 w-5" strokeWidth={2.1} />
            <span className="tooltip">{item.name}</span>
          </NavLink>
        ))}
      </nav>

      <div className="flex flex-col items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            haptic("tap");
            toggle();
          }}
          aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
          className="icon-btn group !h-12 !w-12 !rounded-2xl"
        >
          {dark ? <Sun className="h-5 w-5" strokeWidth={2.1} /> : <Moon className="h-5 w-5" strokeWidth={2.1} />}
          <span className="tooltip">{dark ? "Light mode" : "Dark mode"}</span>
        </button>
        <button
          type="button"
          onClick={() => logOut()}
          aria-label="Sign out"
          className="side-btn side-btn-danger group"
        >
          <LogOut className="h-5 w-5" strokeWidth={2.1} />
          <span className="tooltip">Sign out</span>
        </button>
      </div>
    </aside>
  );
}
