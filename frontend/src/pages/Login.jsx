import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function Login() {
  const { user, login, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@clic.ai");
  const [password, setPassword] = useState("admin123");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) navigate("/dashboard", { replace: true });
  }, [user, navigate]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await login(email, password);
    setSubmitting(false);
    if (res.ok) {
      toast.success("Welcome back");
      navigate("/dashboard");
    } else {
      toast.error(res.error || "Login failed");
    }
  };

  if (loading) return null;

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-2 bg-background text-foreground">
      {/* Left brand panel */}
      <div className="hidden lg:flex flex-col justify-between bg-card border-r border-border p-12 grain-bg">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-primary/10 border border-primary/30 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-primary" strokeWidth={1.6} />
          </div>
          <div>
            <div className="font-display font-semibold text-lg leading-tight">CLIC AI</div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Internal Engineering Platform
            </div>
          </div>
        </div>

        <div className="max-w-md space-y-5">
          <div className="text-overline">For developers, by developers</div>
          <h2 className="font-display text-4xl font-medium leading-tight tracking-tight">
            Automate KB rules.
            <br />
            <span className="text-primary">Ship faster.</span>
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Upload menu files, watch automation runs in real time, search SKUs, and let the
            assistant answer questions about your knowledge base — all in one workspace.
          </p>
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
            <Metric n="2.4k+" l="KB Rules" />
            <Metric n="98.7%" l="Success" />
            <Metric n="120ms" l="Median" />
          </div>
        </div>

        <div className="text-[11px] text-muted-foreground font-mono">
          v2.6.0 · build a3f8c1 · feb 2026
        </div>
      </div>

      {/* Right form */}
      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-sm space-y-7">
          <div className="lg:hidden flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-primary/10 border border-primary/30 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-primary" strokeWidth={1.6} />
            </div>
            <div className="font-display font-semibold text-lg">CLIC AI</div>
          </div>

          <div>
            <div className="text-overline mb-2">Sign in</div>
            <h1 className="font-display text-3xl font-medium tracking-tight">
              Welcome back
            </h1>
            <p className="text-sm text-muted-foreground mt-2">
              Use your engineering credentials to access the workspace.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4" data-testid="login-form">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-medium">Email</Label>
              <Input
                id="email"
                data-testid="login-email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@clic.ai"
                required
                className="font-mono text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-medium">Password</Label>
              <Input
                id="password"
                data-testid="login-password-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="font-mono text-sm"
              />
            </div>
            <Button
              type="submit"
              data-testid="login-submit-button"
              disabled={submitting}
              className="w-full group"
            >
              {submitting ? "Signing in…" : (
                <>
                  Sign in
                  <ArrowRight className="w-4 h-4 ml-1.5 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </Button>
          </form>

          <div className="border border-dashed border-border rounded-md p-3 text-[11px] text-muted-foreground font-mono">
            <div className="text-overline mb-1.5">Demo credentials</div>
            admin@clic.ai · admin123
          </div>
        </div>
      </div>
    </div>
  );
}

const Metric = ({ n, l }) => (
  <div>
    <div className="font-display text-xl font-medium">{n}</div>
    <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mt-0.5">{l}</div>
  </div>
);
