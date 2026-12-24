import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/supabase";
import { type Expense } from "@/types";
import { fromRow, toRow } from "@/lib/mappers";
import { isMissingTable, friendlyTableError } from "@/lib/errors";
import { onDataChanged } from "@/lib/events";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";

export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const fetchExpenses = useCallback(async () => {
    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .order("spent_at", { ascending: false })
      .order("created_at", { ascending: false });

    if (!error && data) {
      setError(null);
      setMissing(false);
      setExpenses(data.map((row) => fromRow<Expense>(row)));
    } else if (error) {
      console.error("Failed to load expenses:", error.message);
      setError(error.message);
      setMissing(isMissingTable(error));
      setExpenses([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        fetchExpenses();
      } else if (event === "SIGNED_OUT") {
        setExpenses([]);
        setLoading(false);
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        fetchExpenses();
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchExpenses]);

  useEffect(() => onDataChanged("expenses", fetchExpenses), [fetchExpenses]);

  const addExpense = useCallback(
    async (expense: Omit<Expense, "id" | "createdAt" | "updatedAt" | "userId">) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { ok: false, message: "You need to be signed in." };

      const { data, error } = await supabase
        .from("expenses")
        .insert({ ...toRow(expense), user_id: user.id })
        .select()
        .single();

      if (error) {
        console.error("Failed to add expense:", error.message);
        setError(error.message);
        setMissing(isMissingTable(error));
        return { ok: false, message: friendlyTableError(error, "expenses") };
      }
      if (data) {
        setExpenses((prev) => [fromRow<Expense>(data), ...prev]);
        setError(null);
        setMissing(false);
        successToast("Expense saved.");
        haptic("light");
      }
      return { ok: true };
    },
    []
  );

  const deleteExpense = useCallback(async (id: string) => {
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) {
      console.error("Failed to delete expense:", error.message);
      return false;
    }
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    successToast("Expense deleted.");
    haptic("light");
    return true;
  }, []);

  return { expenses, loading, error, missing, addExpense, deleteExpense, refetch: fetchExpenses };
}
