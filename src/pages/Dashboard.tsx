import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { QuickCapture } from "@/components/widgets/QuickCapture";
import { TodoList } from "@/components/widgets/TodoList";
import { GoalsGrid } from "@/components/widgets/GoalsGrid";
import { BookTracker } from "@/components/widgets/BookTracker";
import { HabitStreaks } from "@/components/widgets/HabitStreaks";
import { TodaySchedule } from "@/components/widgets/TodaySchedule";
import { PageTopBar, AppFooter, QuickThemeButton } from "@/components/layout/PageTopBar";
import { useUIStore } from "@/store";
import { Crosshair } from "lucide-react";
import { cn } from "@/lib/utils";
import { scrollToAnchor } from "@/lib/scroll";

export function Dashboard() {
  const { user, loading } = useAuth();
  const { focusMode, toggleFocusMode } = useUIStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [greeting, setGreeting] = useState("Good morning");

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");
  }, []);

  // Supports links like /#todo, /#goals, /#books (QuickCapture recent chips etc.).
  // If the section is hidden by focus mode, open its full page instead.
  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.slice(1);
    const timer = window.setTimeout(() => {
      if (scrollToAnchor(id)) return;
      if (id === "goals") navigate("/goals", { replace: true });
      else if (id === "books") navigate("/library", { replace: true });
      else if (id === "habits") navigate("/habits", { replace: true });
    }, 140);
    return () => window.clearTimeout(timer);
  }, [location.hash, location.key, focusMode, navigate]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[color:var(--pl-border)] border-t-[color:var(--pl-accent)]" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const today = new Date().toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const handle = user.email?.split("@")[0] ?? "there";

  return (
    <div className="flex flex-1 flex-col">
      <PageTopBar eyebrow={today} title={`${greeting}, ${handle}.`}>
        {focusMode && (
          <span className="hidden items-center gap-1.5 rounded-full tint-accent px-3 py-1.5 text-[11px] font-semibold text-accent sm:inline-flex">
            <Crosshair className="h-3.5 w-3.5" />
            Today only
          </span>
        )}
        <button
          type="button"
          onClick={toggleFocusMode}
          aria-pressed={focusMode}
          title={focusMode ? "Exit focus mode" : "Focus mode - show only today"}
          aria-label="Toggle focus mode"
          className={cn("icon-btn", focusMode && "icon-btn-active")}
        >
          <Crosshair className="h-[18px] w-[18px]" strokeWidth={2.1} />
        </button>
        <QuickThemeButton />
      </PageTopBar>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 pb-4 pt-5 sm:px-7 lg:px-10 lg:pt-7">
        <div className="stagger grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-12">
          <div className="md:col-span-2 xl:col-span-12">
            <QuickCapture />
          </div>

          <div
            id="todo"
            className={cn("scroll-mt-24 md:col-span-1", focusMode ? "xl:col-span-6" : "xl:col-span-4")}
          >
            <TodoList />
          </div>
          <div
            id="schedule"
            className={cn("scroll-mt-24 md:col-span-1", focusMode ? "xl:col-span-6" : "xl:col-span-4")}
          >
            <TodaySchedule />
          </div>

          {!focusMode && (
            <>
              <div id="habits" className="scroll-mt-24 md:col-span-2 xl:col-span-4">
                <HabitStreaks />
              </div>
              <div id="goals" className="scroll-mt-24 md:col-span-2 xl:col-span-8">
                <GoalsGrid />
              </div>
              <div id="books" className="scroll-mt-24 md:col-span-2 xl:col-span-4">
                <BookTracker />
              </div>
            </>
          )}
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
