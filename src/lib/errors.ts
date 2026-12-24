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

/**
 * The Supabase password-strength error lists entire character sets
 * ("...at least one character of each: abcdefg..., ABCDEFG..., 0123456789, ...").
 * Swap it for a short bulleted checklist people can actually read.
 */
export function passwordRequirementMessage(): string {
  return (
    "Password must include:\n" +
    "• a lowercase letter\n" +
    "• an uppercase letter\n" +
    "• a number\n" +
    "• a special character"
  );
}

/** Turn common Supabase auth errors into plain, specific messages. */
export function friendlyPasswordError(
  err: unknown,
  fallback = "Couldn't update your password. Try again."
): string {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  if (/Password should contain at least one character of each/i.test(msg)) {
    return passwordRequirementMessage();
  }
  if (/Password should be at least \d+ characters/i.test(msg)) {
    const min = msg.match(/at least (\d+)/)?.[1] ?? "6";
    return `Password must be at least ${min} characters.`;
  }
  if (/invalid login credentials/i.test(msg)) return "Current password is incorrect.";
  if (/should be different|different from the old/i.test(msg)) {
    return "Choose a new password that's different from your old one.";
  }
  if (/rate limit|too many/i.test(msg)) return "Too many attempts. Wait a moment and try again.";
  return msg || fallback;
}
