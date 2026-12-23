import { PageTopBar, AppFooter, QuickThemeButton } from "@/components/layout/PageTopBar";
import { GoalsGrid } from "@/components/widgets/GoalsGrid";

export function GoalsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageTopBar eyebrow="Aim high" title="Goals">
        <QuickThemeButton />
      </PageTopBar>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-4 pt-5 sm:px-7 lg:px-10 lg:pt-7">
        <div className="stagger">
          <GoalsGrid showLink={false} />
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
