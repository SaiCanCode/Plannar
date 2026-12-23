/**
 * Supabase returns snake_case columns (due_date, total_pages, last_date ...),
 * while the app speaks camelCase (dueDate, totalPages, lastDate ...).
 * These two tiny converters keep every hook consistent with the DB schema.
 */

export type Row = Record<string, unknown>;

const toSnakeKey = (key: string) => key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const toCamelKey = (key: string) => key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** App model -> Supabase row payload (e.g. { dueDate } -> { due_date }). */
export function toRow<T extends object>(model: T): Row {
  const row: Row = {};
  for (const [key, value] of Object.entries(model)) {
    if (value !== undefined) row[toSnakeKey(key)] = value;
  }
  return row;
}

/** Supabase row -> app model (e.g. { due_date } -> { dueDate }). */
export function fromRow<T>(row: Row | null | undefined): T {
  const model: Row = {};
  if (!row) return model as T;
  for (const [key, value] of Object.entries(row)) {
    model[toCamelKey(key)] = value;
  }
  return model as T;
}
