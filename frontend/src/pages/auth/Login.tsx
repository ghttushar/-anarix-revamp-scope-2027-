import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { softBind, AuthShell, PasswordInput, TermsLine } from "@/components/auth/AuthShell";
import { Field, useFieldValidation } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/contexts/SessionContext";
import { useAccounts } from "@/contexts/AccountContext";
import { useMarketplace } from "@/contexts/MarketplaceContext";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const navigate = useNavigate();
  const { signIn, signInDemo } = useSession();
  const { isOnboarding, hasAccounts, addAccount, completeOnboarding } = useAccounts();
  const { setMarketplace } = useMarketplace();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const v = useFieldValidation({
    email: (x) => (!x ? "Enter your work email" : EMAIL.test(x) ? null : "Use a full email, like name@brand.com"),
    password: (x) => (x ? null : "Enter your password"),
  });

  /** Prototype shortcut: sign in as the demo user, skip sign-up and onboarding, and land on the dashboard. */
  const skipOnboarding = () => {
    signInDemo();
    if (!hasAccounts) {
      addAccount({ marketplace: "walmart", kind: "seller", accountType: "seller", merchantName: "Demo Store", merchantId: "DEMO123", region: "US", status: "connected", lastSync: new Date().toISOString() });
      setMarketplace("walmart");
    }
    completeOnboarding();
    navigate("/profitability/dashboard", { replace: true });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!v.validateAll({ email, password })) return;
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      navigate(isOnboarding || !hasAccounts ? "/onboarding" : "/profitability/dashboard", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your Anarix workspace." footer={<TermsLine />}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Work email" error={v.error("email")}>
          <Input type="email" autoComplete="email" autoFocus placeholder="name@brand.com" value={email} onChange={(e) => setEmail(e.target.value)} {...softBind(v, "email", email)} />
        </Field>
        <div className="relative">
          <Link to="/forgot-password" className="absolute right-0 top-0 text-2xs font-medium text-primary-text hover:underline">
            Forgot password?
          </Link>
          <Field label="Password" error={v.error("password")}>
            <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} {...softBind(v, "password", password)} />
          </Field>
        </div>
        {error && (
          <p className="rounded-md bg-destructive/[0.06] px-3 py-2 text-xs text-destructive" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" loading={busy}>
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        New to Anarix?{" "}
        <Link to="/signup" className="font-medium text-primary-text hover:underline">
          Create an account
        </Link>
      </p>
      {/* prototype-only: straight to the app as the demo user */}
      <p className="mt-3 text-center">
        <button type="button" onClick={skipOnboarding} className="text-2xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
          Skip onboarding
        </button>
      </p>
    </AuthShell>
  );
}
