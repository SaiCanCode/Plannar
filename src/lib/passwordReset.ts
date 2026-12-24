/**
 * Recovery-link bookkeeping for the password reset flow.
 *
 * Supabase's implicit-flow recovery link puts the session tokens (and
 * `type=recovery`) in the URL hash and then strips the hash during client
 * initialisation. We capture that signal synchronously *before* the Supabase
 * client is created so the Reset password screen can tell a recovery session
 * apart from a normal signed-in session, even across a reload.
 */
const RECOVERY_KEY = "plannar-password-recovery";

export interface InitialAuthUrlInfo {
  /** True when this page load came from a valid-shaped password recovery link. */
  isRecovery: boolean;
  /** True when the URL carries an auth error (expired / used link). */
  hasError: boolean;
  errorDescription: string | null;
  /** Present for email templates that link with `?token_hash=...&type=recovery`. */
  tokenHash: string | null;
}

function readInitialAuthUrl(): InitialAuthUrlInfo {
  if (typeof window === "undefined") {
    return { isRecovery: false, hasError: false, errorDescription: null, tokenHash: null };
  }

  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const search = new URL(window.location.href).searchParams;
  const pick = (key: string) => hash.get(key) ?? search.get(key);

  const error = pick("error");
  const errorCode = pick("error_code");
  const errorDescription = pick("error_description");
  const hasError = Boolean(error || errorCode || errorDescription);
  const tokenHash = search.get("token_hash");

  const type = pick("type");
  const isResetPath = window.location.pathname.replace(/\/+$/, "") === "/reset-password";
  const isRecovery =
    !hasError &&
    (type === "recovery" || (isResetPath && Boolean(hash.get("access_token"))));

  return {
    isRecovery,
    hasError,
    errorDescription: errorDescription?.replace(/\+/g, " ") ?? null,
    tokenHash,
  };
}

/** Snapshot of the URL as it was when the app booted (before Supabase cleans it). */
export const initialAuthUrl: InitialAuthUrlInfo = readInitialAuthUrl();

if (initialAuthUrl.isRecovery) markRecoveryPending();

export function markRecoveryPending(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(RECOVERY_KEY, "1");
  } catch {
    // Storage can be unavailable in private contexts; the PASSWORD_RECOVERY
    // auth event still covers the live session in that case.
  }
}

export function clearRecoveryPending(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(RECOVERY_KEY);
  } catch {
    // ignore
  }
}

export function hasPendingRecovery(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(RECOVERY_KEY) === "1";
  } catch {
    return false;
  }
}
