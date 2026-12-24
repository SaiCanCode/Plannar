import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/supabase";
import { type Task } from "@/types";
import { fromRow, toRow } from "@/lib/mappers";
import { onDataChanged } from "@/lib/events";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTasks = useCallback(async () => {
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setTasks(data.map((row) => fromRow<Task>(row)));
    } else if (error) {
      console.error("Failed to load tasks:", error.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        fetchTasks();
      } else if (event === "SIGNED_OUT") {
        setTasks([]);
        setLoading(false);
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        fetchTasks();
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchTasks]);

  // Refetch when another widget (QuickCapture) files a task.
  useEffect(() => onDataChanged("tasks", fetchTasks), [fetchTasks]);

  const addTask = useCallback(
    async (task: Omit<Task, "id" | "createdAt" | "updatedAt" | "userId">): Promise<string | null> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const { data, error } = await supabase
        .from("tasks")
        .insert({ ...toRow(task), user_id: user.id })
        .select()
        .single();

      if (error) {
        console.error("Failed to add task:", error.message);
        return null;
      }
      if (data) {
        setTasks((prev) => [fromRow<Task>(data), ...prev]);
        successToast("Task added.");
        haptic("light");
        return data.id;
      }
      return null;
    },
    []
  );

  const toggleTask = useCallback(async (id: string, completed: boolean) => {
    const completedAt = completed ? new Date().toISOString() : null;
    const { error } = await supabase
      .from("tasks")
      .update({ completed, completed_at: completedAt })
      .eq("id", id);

    if (!error) {
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed, completedAt } : t)));
      if (completed) {
        successToast("Task completed.");
        haptic("success");
      } else {
        successToast("Task reopened.");
      }
    }
  }, []);

  const deleteTask = useCallback(async (id: string) => {
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (!error) {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      successToast("Task deleted.");
      haptic("light");
    }
  }, []);

  return { tasks, loading, addTask, toggleTask, deleteTask, refetch: fetchTasks };
}
