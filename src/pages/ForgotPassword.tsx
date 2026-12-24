import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { LayoutDashboard, ArrowLeft } from "lucide-react";
import { successToast } from "@/lib/toasts";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { resetPassword } = useAuth();

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    setIsLoading(true);
    try {
      await resetPassword(email.trim());
      successToast("Password reset link sent.");
      setInfo(
        "If an account exists for that email, a reset link is on its way. Open it on this device to choose a new password - check spam if it doesn't arrive."
      );
      setEmail("");
    } catch (err: any) {
      const msg = err?.message || "";
      if (/rate limit|too many|security purposes/i.test(msg)) {
        setError("Too many reset emails were requested. Wait a few minutes, then try again.");
      } else if (/invalid.*email|unable to validate email/i.test(msg)) {
        setError("That email address doesn't look right. Check it and try again.");
      } else {
        setError(msg || "Couldn't send the reset email. Try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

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
            <CardTitle className="!mt-3 !text-2xl">Forgot password?</CardTitle>
            <CardDescription>Enter your email and we’ll send a reset link.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div
                role="alert"
                className="tint-danger tint-danger-border rounded-xl border px-3.5 py-2.5 text-sm font-medium text-danger"
              >
                {error}
              </div>
            )}
            {info && (
              <div
                role="status"
                className="tint-success tint-success-border-soft rounded-xl border px-3.5 py-2.5 text-sm font-medium text-success"
              >
                {info}
              </div>
            )}

            <form onSubmit={handleReset} className="space-y-3.5">
              <Input
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" size="lg" className="!mt-5 w-full" disabled={isLoading}>
                {isLoading ? "Sending…" : "Send reset link"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
