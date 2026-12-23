import { useState, useEffect } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { LayoutDashboard, ArrowLeft } from "lucide-react";

export function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [resetReady, setResetReady] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { updatePassword } = useAuth();

  useEffect(() => {
    // Supabase passes a recovery token via URL query params
    const type = searchParams.get("type");
    const otp = searchParams.get("otp");
    if (type === "recovery" && otp) {
      setResetReady(true);
    } else {
      setError("Invalid or expired reset link. Request a new one on the sign-in page.");
    }
  }, [searchParams]);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!resetReady) return;
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setIsLoading(true);
    try {
      await updatePassword(password);
      setInfo("");
      setError("");
      // Clear URL params so refreshing doesn’t re-trigger
      window.history.replaceState({}, document.title, window.location.pathname);
      setResetReady(false);
    } catch (err: any) {
      setError(err.message || "Couldn’t reset your password. Try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (!resetReady) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <Card className="card-static !p-6 sm:!p-8">
            <CardHeader className="items-center pb-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-danger text-white mx-auto mb-3">
                <ArrowLeft className="h-5 w-5" />
              </div>
              <CardTitle className="!text-2xl">Reset link expired</CardTitle>
              <CardDescription>Request a new one to continue.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted">
                This reset link is no longer valid. Links expire after a short time for your security.
              </p>
              <Link to="/login" className="block">
                <Button type="button" variant="soft" size="lg" className="w-full">
                  Go to sign in
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Card className="card-static !p-6 sm:!p-8">
          <CardHeader className="pb-5">
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs font-semibold text-muted transition-colors hover:bg-[color-mix(in_srgb,var(--pl-text-muted)_10%,transparent)] hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to sign in
            </button>
            <div className="flex items-center gap-2.5">
              <span className="brand-tile flex h-11 w-11 items-center justify-center rounded-2xl text-white">
                <LayoutDashboard className="h-5 w-5" />
              </span>
              <span className="font-display text-xl font-extrabold tracking-[0.08em] text-ink">PLANNAR</span>
            </div>
            <CardTitle className="!mt-3 !text-2xl">Reset your password</CardTitle>
            <CardDescription>Choose a new password for your account.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div className="tint-danger tint-danger-border rounded-xl border px-3.5 py-2.5 text-sm font-medium text-danger">
                {error}
              </div>
            )}
            {info && (
              <div className="tint-success tint-success-border-soft rounded-xl border px-3.5 py-2.5 text-sm font-medium text-success">
                {info}
              </div>
            )}

            <form onSubmit={handleReset} className="space-y-3.5">
              <Input
                label="New password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
              <Input
                label="Confirm new password"
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" size="lg" className="!mt-5 w-full" disabled={isLoading}>
                {isLoading ? "Resetting…" : "Reset password"}
              </Button>
            </form>

            <p className="mt-6 border-t border-border pt-5 text-center text-xs text-muted">
              No subscription · No payments · No AI · Yours
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
