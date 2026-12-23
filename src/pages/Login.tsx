import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { LayoutDashboard } from "lucide-react";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { signIn } = useAuth();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      await signIn(email, password);
      navigate("/");
    } catch (err: any) {
      const msg = err?.message || "Login failed";
      if (msg.includes("Invalid login credentials")) {
        setError("Invalid email or password. If you don't have an account yet, create one below.");
      } else if (msg.includes("Email not confirmed")) {
        setError("Please confirm your email first — check your inbox for the confirmation link.");
      } else {
        setError(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Card className="card-static !p-6 sm:!p-8">
          <CardHeader className="items-center pb-6 text-center">
            <div className="mb-2 flex items-center gap-2.5">
              <span className="brand-tile flex h-11 w-11 items-center justify-center rounded-2xl text-white">
                <LayoutDashboard className="h-5 w-5" />
              </span>
              <span className="font-display text-xl font-extrabold tracking-[0.08em] text-ink">PLANNAR</span>
            </div>
            <CardTitle className="!text-2xl">Welcome back.</CardTitle>
            <CardDescription>Lock in. Plan your day.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div className="tint-danger tint-danger-border rounded-xl border px-3.5 py-2.5 text-sm font-medium text-danger">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-3.5">
              <Input
                label="Email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                label="Password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" size="lg" className="!mt-5 w-full" disabled={isLoading}>
                {isLoading ? "Signing in…" : "Sign in"}
              </Button>
              <Link to="/forgot-password" className="block text-center mt-2">
                <Button type="button" variant="ghost" size="sm" className="w-full text-[11px]">
                  Forgot password?
                </Button>
              </Link>
            </form>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-surface px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
                  New here?
                </span>
              </div>
            </div>

            <Link to="/register" className="block">
              <Button type="button" variant="soft" size="lg" className="w-full">
                Create an account
              </Button>
            </Link>
          </CardContent>

          <p className="mt-6 border-t border-border pt-5 text-center text-xs text-muted">
            No subscription · No payments · No AI · Yours
          </p>
        </Card>
      </div>
    </div>
  );
}
