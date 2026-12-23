import { PageTopBar, AppFooter, QuickThemeButton } from "@/components/layout/PageTopBar";
import { HabitStreaks } from "@/components/widgets/HabitStreaks";

export function HabitsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageTopBar eyebrow="Show up daily" title="Habits">
        <QuickThemeButton />
      </PageTopBar>
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-4 pt-5 sm:px-7 lg:px-10 lg:pt-7">
        <div className="stagger">
          <HabitStreaks showLink={false} />
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
