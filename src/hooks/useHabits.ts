import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/supabase";
import { type Habit } from "@/types";
import { fromRow } from "@/lib/mappers";
import { onDataChanged, notifyDataChanged } from "@/lib/events";
import { customHabitKind, customHabitName } from "@/lib/habitKinds";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";

const DAY_MS = 24 * 60 * 60 * 1000;

export function useHabits() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHabits = useCallback(async () => {
    const { data, error } = await supabase
      .from("habits")
      .select("*");

    if (!error && data) {
      setHabits(data.map((row) => fromRow<Habit>(row)));
    } else if (error) {
      console.error("Failed to load habits:", error.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        fetchHabits();
      } else if (event === "SIGNED_OUT") {
        setHabits([]);
        setLoading(false);
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        fetchHabits();
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchHabits]);

  useEffect(() => onDataChanged("habits", fetchHabits), [fetchHabits]);

  const logHabit = useCallback(async (kind: Habit["kind"]) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const today = new Date().toISOString().split("T")[0];

    const { data: existingRow, error: fetchError } = await supabase
      .from("habits")
      .select("*")
      .eq("kind", kind)
      .maybeSingle();

    if (fetchError) {
      console.error("Failed to load habit:", fetchError.message);
      return;
    }

    if (existingRow) {
      const habit = fromRow<Habit>(existingRow);
      if (habit.lastDate === today) return; // already logged today

      const last = habit.lastDate ? new Date(habit.lastDate) : null;
      const diffMs = last ? new Date(today).getTime() - last.getTime() : Infinity;
      const newStreak = diffMs >= 0 && diffMs <= DAY_MS ? habit.streak + 1 : 1;
      const newCount = (habit.count ?? 0) + 1;

      const { data: updatedRow, error } = await supabase
        .from("habits")
        .update({ count: newCount, streak: newStreak, last_date: today })
        .eq("id", habit.id)
        .select()
        .single();

      if (error) {
        console.error("Failed to log habit:", error.message);
        return;
      }

      const mapped: Habit = updatedRow
        ? fromRow<Habit>(updatedRow)
        : { ...habit, count: newCount, streak: newStreak, lastDate: today };

      setHabits((prev) =>
        prev.some((h) => h.kind === kind)
          ? prev.map((h) => (h.kind === kind ? mapped : h))
          : [...prev, mapped]
      );
      successToast("Streak logged.");
      haptic("success");
    } else {
      const { data, error } = await supabase
        .from("habits")
        .insert({ kind, count: 1, streak: 1, saved_days: 0, last_date: today, user_id: user.id })
        .select()
        .single();

      if (error) {
        console.error("Failed to create habit:", error.message);
        return;
      }
      if (data) {
        setHabits((prev) => [...prev.filter((h) => h.kind !== kind), fromRow<Habit>(data)]);
        successToast("Streak logged.");
        haptic("success");
      }
    }
  }, []);

  /** Removes the habit row so its streak + count reset to zero. */
  const resetHabit = useCallback(async (id: string) => {
    const { error } = await supabase.from("habits").delete().eq("id", id);
    if (error) {
      console.error("Failed to reset habit:", error.message);
      return false;
    }
    setHabits((prev) => prev.filter((h) => h.id !== id));
    notifyDataChanged("habits");
    successToast("Habit reset.");
    haptic("light");
    return true;
  }, []);

  /**
   * Creates a user-defined habit. The display name lives inside the `kind`
   * column as `custom:<urlencoded name>`, so no schema changes are needed and
   * the habit still syncs through Supabase like every built-in one.
   */
  const createHabit = useCallback(
    async (name: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = name.trim().replace(/\s+/g, " ");
      if (!trimmed) return { ok: false, error: "Give the habit a name first." };
      if (trimmed.length > 48) return { ok: false, error: "Keep the name under 48 characters." };
      const kind = customHabitKind(trimmed);
      const lower = trimmed.toLowerCase();
      if (
        habits.some(
          (h) =>
            h.kind === kind ||
            customHabitName(h.kind).trim().toLowerCase() === lower
        )
      ) {
        return { ok: false, error: `\u201C${trimmed}\u201D is already in your list.` };
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { ok: false, error: "Sign in to track habits." };

      const { data, error } = await supabase
        .from("habits")
        .insert({ kind, count: 0, streak: 0, saved_days: 0, last_date: null, user_id: user.id })
        .select()
        .single();

      if (error) {
        if ((error as { code?: string }).code === "23505") {
          return { ok: false, error: `\u201C${trimmed}\u201D is already in your list.` };
        }
        console.error("Failed to create habit:", error.message);
        return { ok: false, error: "Couldn't create the habit. Try again." };
      }
      if (data) {
        setHabits((prev) => [...prev, fromRow<Habit>(data)]);
        notifyDataChanged("habits");
        successToast("Habit created.");
        haptic("success");
      }
      return { ok: true };
    },
    [habits]
  );

  return { habits, loading, logHabit, resetHabit, createHabit, deleteHabit: resetHabit, refetch: fetchHabits };
}
