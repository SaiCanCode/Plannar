import {
  LayoutDashboard,
  Target,
  Flame,
  Dumbbell,
  Wallet,
  BookHeart,
  BookOpen,
  Calendar,
  Settings,
  Moon,
  Sun,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";

export interface NavItem {
  name: string;
  short: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  to: string;
}

export const NAV_ITEMS: NavItem[] = [
  { name: "Dashboard", short: "Today", icon: LayoutDashboard, to: "/" },
  { name: "Goals", short: "Goals", icon: Target, to: "/goals" },
  { name: "Habits", short: "Habits", icon: Flame, to: "/habits" },
  { name: "Exercise", short: "Move", icon: Dumbbell, to: "/exercise" },
  { name: "Expenses", short: "Spend", icon: Wallet, to: "/expenses" },
  { name: "Journal", short: "Journal", icon: BookHeart, to: "/journal" },
  { name: "Library", short: "Read", icon: BookOpen, to: "/library" },
  { name: "Calendar", short: "Cal", icon: Calendar, to: "/calendar" },
  { name: "Settings", short: "Settings", icon: Settings, to: "/settings" },
];

export const QUICK_ACTIONS = [
  { name: "Light mode", icon: Sun, aria: "Switch to light theme" },
  { name: "Dark mode", icon: Moon, aria: "Switch to dark theme" },
];
