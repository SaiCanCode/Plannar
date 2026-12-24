import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/supabase";
import { type JournalEntry } from "@/types";
import { fromRow, toRow } from "@/lib/mappers";
import { isMissingTable, friendlyTableError } from "@/lib/errors";
import { onDataChanged } from "@/lib/events";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";

export function useJournal() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const fetchEntries = useCallback(async () => {
    const { data, error } = await supabase
      .from("journal_entries")
      .select("*")
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (!error && data) {
      setError(null);
      setMissing(false);
      setEntries(data.map((row) => fromRow<JournalEntry>(row)));
    } else if (error) {
      console.error("Failed to load journal:", error.message);
      setError(error.message);
      setMissing(isMissingTable(error));
      setEntries([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        fetchEntries();
      } else if (event === "SIGNED_OUT") {
        setEntries([]);
        setLoading(false);
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        fetchEntries();
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchEntries]);

  useEffect(() => onDataChanged("journal_entries", fetchEntries), [fetchEntries]);

  const addEntry = useCallback(
    async (entry: Omit<JournalEntry, "id" | "createdAt" | "updatedAt" | "userId">) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { ok: false, message: "You need to be signed in." };

      const { data, error } = await supabase
        .from("journal_entries")
        .insert({ ...toRow(entry), user_id: user.id })
        .select()
        .single();

      if (error) {
        console.error("Failed to add journal entry:", error.message);
        setError(error.message);
        setMissing(isMissingTable(error));
        return { ok: false, message: friendlyTableError(error, "journal_entries") };
      }
      if (data) {
        setEntries((prev) => [fromRow<JournalEntry>(data), ...prev]);
        setError(null);
        setMissing(false);
        successToast("Entry saved.");
        haptic("light");
      }
      return { ok: true };
    },
    []
  );

  const deleteEntry = useCallback(async (id: string) => {
    const { error } = await supabase.from("journal_entries").delete().eq("id", id);
    if (error) {
      console.error("Failed to delete journal entry:", error.message);
      return false;
    }
    setEntries((prev) => prev.filter((e) => e.id !== id));
    successToast("Entry deleted.");
    haptic("light");
    return true;
  }, []);

  return { entries, loading, error, missing, addEntry, deleteEntry, refetch: fetchEntries };
}
