import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/supabase";
import { type Goal } from "@/types";
import { fromRow, toRow } from "@/lib/mappers";
import { onDataChanged } from "@/lib/events";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";

export function useGoals() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchGoals = useCallback(async () => {
    const { data, error } = await supabase
      .from("goals")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setGoals(data.map((row) => fromRow<Goal>(row)));
    } else if (error) {
      console.error("Failed to load goals:", error.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        fetchGoals();
      } else if (event === "SIGNED_OUT") {
        setGoals([]);
        setLoading(false);
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        fetchGoals();
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchGoals]);

  useEffect(() => onDataChanged("goals", fetchGoals), [fetchGoals]);

  const addGoal = useCallback(async (goal: Omit<Goal, "id" | "createdAt" | "updatedAt" | "userId">) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("goals")
      .insert({ ...toRow(goal), user_id: user.id })
      .select()
      .single();

    if (error) {
      console.error("Failed to add goal:", error.message);
      return;
    }
    if (data) {
      setGoals((prev) => [fromRow<Goal>(data), ...prev]);
      successToast("Goal added.");
      haptic("light");
    }
  }, []);

  const updateProgress = useCallback(async (id: string, progress: number, status: Goal["status"]) => {
    const { error } = await supabase
      .from("goals")
      .update({ progress, status })
      .eq("id", id);

    if (!error) {
      setGoals((prev) => prev.map((g) => (g.id === id ? { ...g, progress, status } : g)));
      if (status === "completed") {
        successToast("Goal completed! 🎉");
        haptic("success");
      } else {
        successToast(`Goal updated to ${progress}%.`);
      }
    } else {
      console.error("Failed to update goal:", error.message);
    }
  }, []);

  const deleteGoal = useCallback(async (id: string) => {
    const { error } = await supabase.from("goals").delete().eq("id", id);
    if (error) {
      console.error("Failed to delete goal:", error.message);
      return false;
    }
    setGoals((prev) => prev.filter((g) => g.id !== id));
    successToast("Goal deleted.");
    haptic("light");
    return true;
  }, []);

  return { goals, loading, addGoal, updateProgress, deleteGoal, refetch: fetchGoals };
}
