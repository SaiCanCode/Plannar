import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { LayoutDashboard, ArrowLeft } from "lucide-react";
import { friendlyPasswordError } from "@/lib/errors";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";

export function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { signUp } = useAuth();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setIsLoading(true);
    try {
      const data = await signUp(email, password);
      if (data?.session) {
        // Signed in immediately (email confirmation disabled)
        successToast("Account created - welcome to PLANNAR.");
        haptic("success");
        navigate("/");
      } else {
        // Email confirmation required - Supabase sent a confirmation link
        successToast("Account created. Check your email to confirm.");
        haptic("success");
        setInfo("Account created! Check your email for a confirmation link, then sign in.");
      }
    } catch (err: any) {
      haptic("error");
      setError(friendlyPasswordError(err, "Registration failed"));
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
            <CardTitle className="!mt-3 !text-2xl">Create account</CardTitle>
            <CardDescription>Start locking in today.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div className="tint-danger tint-danger-border whitespace-pre-line rounded-xl border px-3.5 py-2.5 text-sm font-medium text-danger">
                {error}
              </div>
            )}
            {info && (
              <div className="tint-success tint-success-border-soft rounded-xl border px-3.5 py-2.5 text-sm font-medium text-success">
                {info}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-3.5">
              <Input
                label="Email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <PasswordInput
                label="Password"
                placeholder="••••••••"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <PasswordInput
                label="Confirm password"
                placeholder="••••••••"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" size="lg" className="!mt-5 w-full" disabled={isLoading}>
                {isLoading ? "Creating account…" : "Create account"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
