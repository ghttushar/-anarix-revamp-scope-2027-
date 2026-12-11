import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { softBind, AuthShell, PasswordInput, StrengthMeter, TermsLine, passwordStrength } from "@/components/auth/AuthShell";
import { Field, useFieldValidation } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Ink } from "@/components/states/parts";
import { useSession } from "@/contexts/SessionContext";
import { useAccounts } from "@/contexts/AccountContext";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FREE = /@(gmail|yahoo|hotmail|outlook|icloud)\./i;

export default function Signup() {
  const navigate = useNavigate();
  const { signUp } = useSession();
  const { clearAccounts } = useAccounts();
  const [form, setForm] = useState({ first: "", last: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const v = useFieldValidation({
    first: (x) => (x.trim() ? null : "Add your first name"),
    last: (x) => (x.trim() ? null : "Add your last name"),
    email: (x) => (!x ? "Enter your work email" : EMAIL.test(x) ? null : "Use a full email, like name@brand.com"),
    password: (x) => (passwordStrength(x).score >= 2 ? null : "Use 8+ characters with upper and lower case"),
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!v.validateAll(form)) return;
    setBusy(true);
    try {
      clearAccounts();
      await signUp({ firstName: form.first.trim(), lastName: form.last.trim(), email: form.email.trim() }, form.password);
      navigate("/verify-email");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Free for 14 days. Connect a marketplace in about five minutes."
      footer={<TermsLine />}
      headline={
        <>
          Set up once, <Ink>see everything</Ink>.
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" error={v.error("first")}>
            <Input autoComplete="given-name" autoFocus value={form.first} onChange={set("first")} {...softBind(v, "first", form.first)} />
          </Field>
          <Field label="Last name" error={v.error("last")}>
            <Input autoComplete="family-name" value={form.last} onChange={set("last")} {...softBind(v, "last", form.last)} />
          </Field>
        </div>
        <Field label="Work email" error={v.error("email")} hint={FREE.test(form.email) ? "A work email makes it easier to invite your team later." : undefined}>
          <Input type="email" autoComplete="email" placeholder="name@brand.com" value={form.email} onChange={set("email")} {...softBind(v, "email", form.email)} />
        </Field>
        <div>
          <Field label="Password" error={v.error("password")}>
            <PasswordInput autoComplete="new-password" value={form.password} onChange={set("password")} {...softBind(v, "password", form.password)} />
          </Field>
          {!v.error("password") && <StrengthMeter value={form.password} />}
        </div>
        {error && <p className="rounded-md bg-destructive/[0.06] px-3 py-2 text-xs text-destructive" role="alert">{error}</p>}
        <Button type="submit" className="w-full" loading={busy}>
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-primary-text hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
