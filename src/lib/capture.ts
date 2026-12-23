import { supabase } from "@/supabase";
import { localDateString } from "@/lib/utils";
import { isMissingTable } from "@/lib/errors";

export type CaptureKind = "task" | "goal" | "journal" | "book" | "expense";

export interface CaptureResult {
  ok: boolean;
  message?: string;
}

function today() {
  return localDateString();
}

/** Pull the first amount out of "Lunch 12.50" or "12.5 groceries" style text. */
function parseExpense(text: string): { title: string; amount: number } | null {
  const match = text.match(/(\d+(?:[.,]\d{1,2})?)/);
  if (!match || match.index === undefined) return null;
  const amount = Number(match[0].replace(",", "."));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const rawTitle = `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`;
  const title = rawTitle
    .replace(/^[\s\-–—:·₦$€£₵]+/, "")
    .replace(/[\s\-–—:·]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  return { title: title || "Expense", amount: Math.round(amount * 100) / 100 };
}

function friendlyError(error: { message?: string; code?: string } | null, table: string): string {
  if (isMissingTable(error)) {
    return `The "${table}" table isn't set up yet. Run supabase/schema.sql in your Supabase SQL editor, then try again.`;
  }
  return error?.message || "Couldn't save that. Check your connection and try again.";
}

/**
 * Actually files a quick capture into the right Supabase table.
 * Returns a friendly error when something (like a missing table) blocks it.
 */
export async function fileCapture(kind: CaptureKind, rawText: string): Promise<CaptureResult> {
  const text = rawText.trim();
  if (!text) return { ok: false, message: "Nothing to capture yet." };

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "You need to be signed in to capture." };

  if (kind === "task") {
    const { error } = await supabase.from("tasks").insert({
      user_id: user.id,
      title: text,
      priority: "medium",
      category: "",
      completed: false,
      order: 0,
    });
    return error ? { ok: false, message: friendlyError(error, "tasks") } : { ok: true };
  }

  if (kind === "goal") {
    const { error } = await supabase.from("goals").insert({
      user_id: user.id,
      title: text,
      description: "",
      progress: 0,
      status: "active",
      order: 0,
    });
    return error ? { ok: false, message: friendlyError(error, "goals") } : { ok: true };
  }

  if (kind === "book") {
    const byMatch = /^(.*?)\s+by\s+(.+)$/i.exec(text);
    const title = byMatch ? byMatch[1].trim() : text;
    const author = byMatch ? byMatch[2].trim() : "";
    const { error } = await supabase.from("books").insert({
      user_id: user.id,
      title,
      author,
      pages_read: 0,
      status: "reading",
    });
    return error ? { ok: false, message: friendlyError(error, "books") } : { ok: true };
  }

  if (kind === "journal") {
    const { error } = await supabase.from("journal_entries").insert({
      user_id: user.id,
      entry_date: today(),
      content: text,
      mood: null,
    });
    return error ? { ok: false, message: friendlyError(error, "journal_entries") } : { ok: true };
  }

  const expense = parseExpense(text);
  if (!expense) {
    return { ok: false, message: "Add an amount, like “Lunch 12.50”, so it can be filed as an expense." };
  }
  const { error } = await supabase.from("expenses").insert({
    user_id: user.id,
    title: expense.title,
    amount: expense.amount,
    category: "Other",
    spent_at: today(),
  });
  return error ? { ok: false, message: friendlyError(error, "expenses") } : { ok: true };
}
