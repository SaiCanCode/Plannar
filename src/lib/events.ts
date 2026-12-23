/**
 * Tiny cross-widget refresh bus. QuickCapture inserts straight into Supabase,
 * then announces which table changed so any mounted hook (To-do today, Goals,
 * Reading ...) refetches and shows the new row immediately.
 */

export type DataTable =
  | "tasks"
  | "goals"
  | "schedule_blocks"
  | "books"
  | "habits"
  | "journal_entries"
  | "expenses"
  | "exercise_logs";

const EVENT = "plannar:data-changed";

export function notifyDataChanged(table: DataTable) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<{ table: DataTable }>(EVENT, { detail: { table } }));
}

/** Subscribe to changes for one table. Returns an unsubscribe function. */
export function onDataChanged(table: DataTable, handler: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = (event: Event) => {
    const detail = (event as CustomEvent<{ table?: DataTable }>).detail;
    if (!detail || detail.table === table) handler();
  };
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
