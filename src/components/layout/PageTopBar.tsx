import type { ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { useQuickThemeToggle } from "./Sidebar";

interface PageTopBarProps {
  eyebrow?: string;
  title: ReactNode;
  children?: ReactNode;
}

/** Shared sticky header used by every page inside DashboardLayout. */
export function PageTopBar({ eyebrow, title, children }: PageTopBarProps) {
  return (
    <header className="top-bar">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-7 lg:px-10">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-0.5 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
              {eyebrow}
            </p>
          )}
          <h1 className="truncate font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
            {title}
          </h1>
        </div>
        {children && <div className="flex items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}

/** Round 3D button that flips between the Paper (light) and Night (dark) palettes. */
export function QuickThemeButton() {
  const { dark, toggle } = useQuickThemeToggle();
  return (
    <button
      type="button"
      onClick={toggle}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      className="icon-btn"
    >
      {dark ? <Sun className="h-[18px] w-[18px]" strokeWidth={2.1} /> : <Moon className="h-[18px] w-[18px]" strokeWidth={2.1} />}
    </button>
  );
}

/** Plain footer that sits in normal flow at the very end of a page. */
export function AppFooter() {
  return (
    <footer className="px-5 pb-6 pt-8 text-center text-xs font-medium text-muted sm:px-7 lg:px-10">
      <span className="font-display font-semibold tracking-[0.16em] text-ink">PLANNAR</span>
      <span className="mx-2 opacity-50">·</span>
      No subscription · No payments · No AI · Yours
    </footer>
  );
}
