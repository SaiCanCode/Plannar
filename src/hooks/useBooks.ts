import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/supabase";
import { type Book } from "@/types";
import { fromRow, toRow } from "@/lib/mappers";
import { onDataChanged } from "@/lib/events";
import { deleteBookData, notifyReaderChanged } from "@/lib/readerDb";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";

type BookPatch = Partial<Pick<Book, "title" | "author" | "coverUrl" | "totalPages" | "pagesRead" | "status">>;

export function useBooks() {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBooks = useCallback(async () => {
    const { data, error } = await supabase
      .from("books")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setBooks(data.map((row) => fromRow<Book>(row)));
    } else if (error) {
      console.error("Failed to load books:", error.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        fetchBooks();
      } else if (event === "SIGNED_OUT") {
        setBooks([]);
        setLoading(false);
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        fetchBooks();
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchBooks]);

  useEffect(() => onDataChanged("books", fetchBooks), [fetchBooks]);

  const addBook = useCallback(
    async (book: Omit<Book, "id" | "createdAt" | "updatedAt" | "userId">): Promise<Book | null> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const { data, error } = await supabase
        .from("books")
        .insert({ ...toRow(book), user_id: user.id })
        .select()
        .single();

      if (error) {
        console.error("Failed to add book:", error.message);
        return null;
      }
      if (data) {
        const created = fromRow<Book>(data);
        setBooks((prev) => [created, ...prev]);
        successToast("Book added.");
        haptic("light");
        return created;
      }
      return null;
    },
    []
  );

  const updateBook = useCallback(async (id: string, patch: BookPatch) => {
    const { error } = await supabase
      .from("books")
      .update(toRow(patch))
      .eq("id", id);

    if (error) {
      console.error("Failed to update book:", error.message);
      return false;
    }
    setBooks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...patch } : b))
    );
    successToast("Book updated.");
    return true;
  }, []);

  const deleteBook = useCallback(async (id: string) => {
    const { error } = await supabase.from("books").delete().eq("id", id);
    if (error) {
      console.error("Failed to delete book:", error.message);
      return false;
    }
    setBooks((prev) => prev.filter((b) => b.id !== id));
    successToast("Book deleted.");
    haptic("light");
    // Remove any eBook file, reading position and session log kept on this device.
    try {
      await deleteBookData(id);
    } catch (cleanupError) {
      console.error("Failed to clear local reader data:", cleanupError);
    }
    notifyReaderChanged();
    return true;
  }, []);

  return { books, loading, addBook, updateBook, deleteBook, refetch: fetchBooks };
}
