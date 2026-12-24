import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  LayoutDashboard,
  ShieldAlert,
} from "lucide-react";
import { friendlyPasswordError } from "@/lib/errors";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/supabase";
import {
  clearRecoveryPending,
  hasPendingRecovery,
  initialAuthUrl,
  markRecoveryPending,
} from "@/lib/passwordReset";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";

const MIN_PASSWORD_LENGTH = 6;

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="brand-tile flex h-11 w-11 items-center justify-center rounded-2xl text-white">
        <LayoutDashboard className="h-5 w-5" />
      </span>
      <span className="font-display text-xl font-extrabold tracking-[0.08em] text-ink">PLANNAR</span>
    </div>
  );
}

function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs font-semibold text-muted transition-colors hover:bg-[color-mix(in_srgb,var(--pl-text-muted)_10%,transparent)] hover:text-ink"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

function ErrorNotice({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="tint-danger tint-danger-border whitespace-pre-line rounded-xl border px-3.5 py-2.5 text-sm font-medium text-danger"
    >
      {children}
    </div>
  );
}

type View = "loading" | "done" | "recovery" | "change" | "expired" | "signed-out";

export function ResetPassword() {
  const navigate = useNavigate();
  const { user, loading: authLoading, updatePassword, changePassword } = useAuth();

  // Session-storage flag set before Supabase consumes a recovery link (or on
  // the PASSWORD_RECOVERY event), so reloads stay in recovery mode.
  const [recovery, setRecovery] = useState(() => hasPendingRecovery());
  const [verifying, setVerifying] = useState(
    () => Boolean(initialAuthUrl.tokenHash) && !initialAuthUrl.hasError
  );
  const [linkFailed, setLinkFailed] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState(false);

  // A live PASSWORD_RECOVERY event (Supabase finishes the hash exchange after
  // mount, or the link was opened without a full page reload).
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        markRecoveryPending();
        setRecovery(true);
        setLinkFailed(false);
        setError("");
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  // Email templates that use {{ .TokenHash }} arrive as ?token_hash=... instead
  // of implicit hash tokens; exchange it for a recovery session here.
  // The ref prevents StrictMode's double effect run from redeeming the
  // one-time token twice.
  const verifyStarted = useRef(false);
  useEffect(() => {
    const tokenHash = initialAuthUrl.tokenHash;
    if (!tokenHash || initialAuthUrl.hasError || verifyStarted.current) return;
    verifyStarted.current = true;
    (async () => {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: "recovery",
      });
      if (verifyError) {
        clearRecoveryPending();
        setRecovery(false);
        setLinkFailed(true);
      } else {
        markRecoveryPending();
        setRecovery(true);
      }
      setVerifying(false);
      // Keep the one-time token out of the address bar and history.
      window.history.replaceState({}, document.title, window.location.pathname);
    })();
  }, []);

  // A recovery flag with no session behind it means the link was invalid,
  // already used, or expired.
  useEffect(() => {
    if (authLoading || verifying) return;
    if (recovery && !user) {
      clearRecoveryPending();
      setRecovery(false);
      setLinkFailed(true);
    }
  }, [authLoading, verifying, recovery, user]);

  const isChangeMode = !recovery && Boolean(user);
  const linkExpired = linkFailed || initialAuthUrl.hasError;

  let view: View;
  if (done) view = "done";
  else if (authLoading || verifying) view = "loading";
  else if (recovery) view = user ? "recovery" : "expired";
  else if (linkExpired) view = "expired";
  else if (user) view = "change";
  else view = "signed-out";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    if (isChangeMode) {
      if (!currentPassword) {
        setError("Enter your current password.");
        return;
      }
      if (currentPassword === password) {
        setError("Choose a new password that's different from your old one.");
        return;
      }
    }

    setIsLoading(true);
    try {
      if (isChangeMode) {
        if (!user?.email) {
          throw new Error("Your account doesn't have an email address to verify.");
        }
        await changePassword(user.email, currentPassword, password);
      } else {
        await updatePassword(password);
      }
      clearRecoveryPending();
      setCurrentPassword("");
      setPassword("");
      setConfirmPassword("");
      setDone(true);
      successToast("Password updated.");
      haptic("success");
    } catch (err) {
      haptic("error");
      setError(friendlyPasswordError(err));
    } finally {
      setIsLoading(false);
    }
  };

  let card: ReactNode;

  if (view === "loading") {
    card = (
      <Card className="card-static !p-6 sm:!p-8">
        <div className="flex flex-col items-center gap-3 py-6 text-center" role="status" aria-live="polite">
          <span className="icon-tile icon-tile-soft animate-pulse">
            <KeyRound className="h-4 w-4" />
          </span>
          <div>
            <CardTitle>Checking your reset link…</CardTitle>
            <CardDescription className="mt-1">One moment while we verify it.</CardDescription>
          </div>
        </div>
      </Card>
    );
  } else if (view === "done") {
    card = (
      <Card className="card-static !p-6 sm:!p-8">
        <CardHeader className="items-center pb-6 text-center">
          <div className="mb-2">
            <BrandMark />
          </div>
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-success text-white">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <CardTitle className="!text-2xl">Password updated</CardTitle>
          <CardDescription>
            {recovery
              ? "Your new password is saved. You're still signed in — continue to PLANNAR."
              : "Your new password is saved. Use it the next time you sign in."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {recovery ? (
            <Button type="button" size="lg" className="w-full" onClick={() => navigate("/")}>
              Continue to PLANNAR
            </Button>
          ) : (
            <>
              <Button type="button" size="lg" className="w-full" onClick={() => navigate("/settings")}>
                Back to settings
              </Button>
              <Link to="/" className="block">
                <Button type="button" variant="ghost" size="sm" className="w-full">
                  Go to dashboard
                </Button>
              </Link>
            </>
          )}
        </CardContent>
      </Card>
    );
  } else if (view === "recovery") {
    card = (
      <Card className="card-static !p-6 sm:!p-8">
        <CardHeader className="pb-5">
          <div className="mb-2">
            <BrandMark />
          </div>
          <CardTitle className="!mt-3 !text-2xl">Choose a new password</CardTitle>
          <CardDescription>
            You're resetting the password for{" "}
            <span className="break-all font-semibold text-ink">{user?.email}</span>. Use at least{" "}
            {MIN_PASSWORD_LENGTH} characters.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <ErrorNotice>{error}</ErrorNotice>}
          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            <PasswordInput
              label="New password"
              placeholder="••••••••"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={MIN_PASSWORD_LENGTH}
            />
            <PasswordInput
              label="Confirm new password"
              placeholder="••••••••"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={MIN_PASSWORD_LENGTH}
            />
            <Button type="submit" size="lg" className="!mt-5 w-full" disabled={isLoading}>
              {isLoading ? "Updating…" : "Update password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  } else if (view === "change") {
    card = (
      <Card className="card-static !p-6 sm:!p-8">
        <CardHeader className="pb-5">
          <BackButton label="Back to settings" onClick={() => navigate("/settings")} />
          <div className="flex items-center gap-2.5">
            <BrandMark />
          </div>
          <CardTitle className="!mt-3 !text-2xl">Reset your password</CardTitle>
          <CardDescription>
            Signed in as <span className="break-all font-semibold text-ink">{user?.email}</span>.
            Confirm your current password, then choose a new one (at least {MIN_PASSWORD_LENGTH}{" "}
            characters).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <ErrorNotice>{error}</ErrorNotice>}
          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            <PasswordInput
              label="Current password"
              placeholder="••••••••"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <PasswordInput
              label="New password"
              placeholder="••••••••"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={MIN_PASSWORD_LENGTH}
            />
            <PasswordInput
              label="Confirm new password"
              placeholder="••••••••"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={MIN_PASSWORD_LENGTH}
            />
            <Button type="submit" size="lg" className="!mt-5 w-full" disabled={isLoading}>
              {isLoading ? "Updating…" : "Update password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  } else if (view === "expired") {
    card = (
      <Card className="card-static !p-6 sm:!p-8">
        <CardHeader className="items-center pb-6 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-danger text-white">
            <ShieldAlert className="h-5 w-5" />
          </span>
          <CardTitle className="!text-2xl">Reset link expired</CardTitle>
          <CardDescription>Request a new one to continue.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm leading-relaxed text-muted">
            {user
              ? "You're already signed in. This old link can't be used, but you can still set a new password from Settings → Account."
              : "This reset link is invalid, has already been used, or has expired. Links only work once and expire after a short time."}
          </p>
          {user ? (
            <>
              <Button
                type="button"
                size="lg"
                className="w-full"
                onClick={() => navigate("/settings")}
              >
                Open settings
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => navigate("/")}
              >
                Back to PLANNAR
              </Button>
            </>
          ) : (
            <>
              <Link to="/forgot-password" className="block">
                <Button type="button" size="lg" className="w-full">
                  Request a new link
                </Button>
              </Link>
              <Link to="/login" className="block">
                <Button type="button" variant="ghost" size="sm" className="w-full">
                  Back to sign in
                </Button>
              </Link>
            </>
          )}
        </CardContent>
      </Card>
    );
  } else {
    card = (
      <Card className="card-static !p-6 sm:!p-8">
        <CardHeader className="pb-5">
          <BackButton label="Back to sign in" onClick={() => navigate("/login")} />
          <div className="flex items-center gap-2.5">
            <BrandMark />
          </div>
          <CardTitle className="!mt-3 !text-2xl">Reset your password</CardTitle>
          <CardDescription>Open the link we email you, or request a fresh one.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm leading-relaxed text-muted">
            Password reset links open a page like this one so you can choose a new password.
            Request a link and we'll email it to you.
          </p>
          <Link to="/forgot-password" className="block">
            <Button type="button" size="lg" className="w-full">
              Request a reset link
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">{card}</div>
    </div>
  );
}
