import { PageTopBar, AppFooter, QuickThemeButton } from "@/components/layout/PageTopBar";
import { BookTracker } from "@/components/widgets/BookTracker";

export function LibraryPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageTopBar eyebrow="Read a little" title="Library">
        <QuickThemeButton />
      </PageTopBar>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-4 pt-5 sm:px-7 lg:px-10 lg:pt-7">
        <div className="stagger">
          <BookTracker showLink={false} />
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
