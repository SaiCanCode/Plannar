/**
 * Detects the PostgREST error Supabase returns when a table has not been
 * created yet (e.g. fresh project where supabase/schema.sql was not run).
 */
export function isMissingTable(error: unknown): boolean {
  const err = error as { code?: string; message?: string } | null | undefined;
  if (!err) return false;
  return (
    err.code === "PGRST205" ||
    err.code === "42P01" ||
    /could not find the table|schema cache|does not exist/i.test(err.message ?? "")
  );
}

export function errorMessage(error: unknown, fallback = "Something went wrong."): string {
  if (!error) return fallback;
  if (typeof error === "string") return error;
  const err = error as { message?: string };
  return err.message || fallback;
}

/** User-facing message for a failed write, including the missing-table hint. */
export function friendlyTableError(
  error: unknown,
  table: string,
  fallback = "Couldn't save that. Check your connection and try again."
): string {
  if (isMissingTable(error)) {
    return `The "${table}" table isn't set up yet. Run supabase/schema.sql in your Supabase SQL editor, then try again.`;
  }
  const err = error as { message?: string } | null | undefined;
  return err?.message || fallback;
}
