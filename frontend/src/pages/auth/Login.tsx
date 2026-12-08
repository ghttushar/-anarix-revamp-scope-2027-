import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { softBind, AuthShell, PasswordInput, TermsLine } from "@/components/auth/AuthShell";
import { Field, useFieldValidation } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/contexts/SessionContext";
import { useAccounts } from "@/contexts/AccountContext";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const navigate = useNavigate();
  const { signIn } = useSession();
  const { isOnboarding, hasAccounts } = useAccounts();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const v = useFieldValidation({
    email: (x) => (!x ? "Enter your work email" : EMAIL.test(x) ? null : "Use a full email, like name@brand.com"),
    password: (x) => (x ? null : "Enter your password"),
  });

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
          <Link to="/forgot-password" className="absolute right-0 top-0 text-2xs font-medium text-primary hover:underline">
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
        <Link to="/signup" className="font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
