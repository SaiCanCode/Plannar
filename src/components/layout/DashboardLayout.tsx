import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { MobileSpeedDial } from "./MobileSpeedDial";
import { ThemeInitializer } from "@/components/theme/ThemeInitializer";

export function DashboardLayout() {
  return (
    <div className="min-h-screen">
      <ThemeInitializer />
      <Sidebar />
      {/* Desktop: leave room for the 5rem icon rail. Mobile: leave room for the FAB speed dial. */}
      <div className="flex min-h-screen flex-col pb-28 md:pb-0 md:pl-20">
        <Outlet />
      </div>
      <MobileSpeedDial />
    </div>
  );
}
