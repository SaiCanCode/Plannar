import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Dashboard } from "@/pages/Dashboard";
import { GoalsPage } from "@/pages/GoalsPage";
import { LibraryPage } from "@/pages/LibraryPage";
import { HabitsPage } from "@/pages/HabitsPage";
import { ExercisePage } from "@/pages/ExercisePage";
import { ExpensesPage } from "@/pages/ExpensesPage";
import { JournalPage } from "@/pages/JournalPage";
import { CalendarPage } from "@/pages/CalendarPage";
import { Login } from "@/pages/Login";
import { Register } from "@/pages/Register";
import { ForgotPassword } from "@/pages/ForgotPassword";
import { ResetPassword } from "@/pages/ResetPassword";
import { Settings } from "@/pages/Settings";
import { GoogleCalendarCallback } from "@/pages/GoogleCalendarCallback";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ThemeBackdrop } from "@/components/theme/ThemeBackdrop";
import { ToastHost } from "@/components/ui/ToastHost";
import { notifications } from "@/lib/notifications";

// The eBook reader (and its EPUB/PDF engines) loads on demand so the main
// bundle stays light for people who are only planning their day.
const ReaderPage = lazy(() => import("@/pages/ReaderPage"));

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function GuestRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function App() {
  // Re-arm every still-future reminder after a page reload.
  useEffect(() => {
    notifications.mount();
  }, []);

  return (
    <BrowserRouter>
      {/* Ambient scene sits behind everything; Routes live above it. */}
      <ThemeBackdrop />
      {/* Action feedback toasts - every important event announces itself. */}
      <ToastHost />
      <div className="relative z-10">
        <Routes>
          <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
          <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
          <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />
          {/* Deliberately not a GuestRoute: it must render both for a
              recovery-link session and for a signed-in user coming from
              Settings -> Account -> Reset password. */}
          <Route path="/reset-password" element={<ResetPassword />} />
          {/* Reader lives outside DashboardLayout so opening a book drops straight into focus. */}
          <Route
            path="/read/:bookId"
            element={
              <ProtectedRoute>
                <Suspense fallback={<div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAF6EE] text-sm font-medium text-[#6b6258]">Opening reader…</div>}>
                  <ReaderPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}
          >
            <Route index element={<Dashboard />} />
            <Route path="goals" element={<GoalsPage />} />
            <Route path="library" element={<LibraryPage />} />
            <Route path="habits" element={<HabitsPage />} />
            <Route path="exercise" element={<ExercisePage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="journal" element={<JournalPage />} />
            <Route path="settings" element={<Settings />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route
              path="__google-calendar-callback"
              element={<GoogleCalendarCallback />}
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
