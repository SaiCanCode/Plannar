import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/supabase";
import { type ScheduleBlock } from "@/types";
import { fromRow, toRow } from "@/lib/mappers";
import { onDataChanged } from "@/lib/events";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";

export function useSchedule() {
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBlocks = useCallback(async () => {
    const { data, error } = await supabase
      .from("schedule_blocks")
      .select("*")
      .order("start", { ascending: true });

    if (!error && data) {
      setBlocks(data.map((row) => fromRow<ScheduleBlock>(row)));
    } else if (error) {
      console.error("Failed to load schedule:", error.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        fetchBlocks();
      } else if (event === "SIGNED_OUT") {
        setBlocks([]);
        setLoading(false);
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        fetchBlocks();
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchBlocks]);

  useEffect(() => onDataChanged("schedule_blocks", fetchBlocks), [fetchBlocks]);

  const addBlock = useCallback(
    async (
      block: Omit<ScheduleBlock, "id" | "createdAt" | "updatedAt" | "userId">
    ): Promise<string | null> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const { data, error } = await supabase
        .from("schedule_blocks")
        .insert({ ...toRow(block), user_id: user.id })
        .select()
        .single();

      if (error) {
        console.error("Failed to add schedule block:", error.message);
        return null;
      }
      if (data) {
        const id = data.id;
        setBlocks((prev) =>
          [fromRow<ScheduleBlock>(data), ...prev].sort(
            (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
          )
        );
        successToast("Block added.");
        haptic("light");
        return id;
      }
      return null;
    },
    []
  );

  const deleteBlock = useCallback(async (id: string) => {
    const { error } = await supabase.from("schedule_blocks").delete().eq("id", id);
    if (error) {
      console.error("Failed to delete schedule block:", error.message);
      return false;
    }
    setBlocks((prev) => prev.filter((b) => b.id !== id));
    successToast("Block deleted.");
    haptic("light");
    return true;
  }, []);

  const updateBlock = useCallback(
    async (
      id: string,
      changes: Partial<
        Pick<ScheduleBlock, "title" | "start" | "end" | "color" | "allDay">
      >
    ): Promise<boolean> => {
      const { error } = await supabase
        .from("schedule_blocks")
        .update(toRow(changes as Record<string, unknown>))
        .eq("id", id);

      if (error) {
        console.error("Failed to update schedule block:", error.message);
        return false;
      }
      setBlocks((prev) =>
        prev.map((b) => (b.id === id ? { ...b, ...changes } : b))
      );
      successToast("Block updated.");
      return true;
    },
    []
  );

  return { blocks, loading, addBlock, deleteBlock, updateBlock, refetch: fetchBlocks };
}
