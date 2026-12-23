/**
 * Habit "kinds" power both the fixed streak tiles (Deep work, Water, Sleep,
 * Journal) and habits the user creates themselves.
 *
 * Custom habits need zero schema changes: the `kind` column is already a free
 * text with a unique index per user, so a custom habit is stored as
 * `custom:<urlencoded name>`. Everything (streak, count, last log date) then
 * syncs through Supabase exactly like a built-in habit.
 */

import {
  BookOpen,
  Brain,
  Coffee,
  Dumbbell,
  Footprints,
  Heart,
  Leaf,
  Mountain,
  Music,
  Smile,
  Sprout,
  Sunrise,
  Wind,
  Zap,
} from "lucide-react";
import type { ElementType } from "react";

export const CUSTOM_HABIT_PREFIX = "custom:";

export const FIXED_HABIT_KINDS = ["focus", "water", "sleep", "journal"] as const;
export type FixedHabitKind = (typeof FIXED_HABIT_KINDS)[number];

export function customHabitKind(name: string): string {
  return CUSTOM_HABIT_PREFIX + encodeURIComponent(name.trim().replace(/\s+/g, " "));
}

export function isCustomHabitKind(kind: string): boolean {
  return kind.startsWith(CUSTOM_HABIT_PREFIX);
}

export function customHabitName(kind: string): string {
  const raw = kind.slice(CUSTOM_HABIT_PREFIX.length);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/* Icons for custom habits are derived from the name's hash so every device
   shows the same icon for the same habit without storing extra columns. */
const HABIT_ICONS: ElementType[] = [
  Sunrise,
  Zap,
  Heart,
  Brain,
  Coffee,
  Dumbbell,
  Sprout,
  Music,
  Footprints,
  BookOpen,
  Mountain,
  Leaf,
  Wind,
  Smile,
];

export function habitIconFor(kind: string): ElementType {
  if (!isCustomHabitKind(kind)) return Sunrise;
  const name = customHabitName(kind);
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return HABIT_ICONS[hash % HABIT_ICONS.length];
}
