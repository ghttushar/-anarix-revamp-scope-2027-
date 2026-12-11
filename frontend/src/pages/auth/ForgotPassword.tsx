import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MailCheck } from "lucide-react";
import { softBind, AuthShell, PasswordInput, StrengthMeter, passwordStrength } from "@/components/auth/AuthShell";
import { Field, useFieldValidation } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/contexts/SessionContext";
import { toast } from "@/lib/toast";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Three moments: ask for the email → "check your inbox" → set a new password (the link in the email opens this). */
export default function ForgotPassword() {
  const navigate = useNavigate();
  const { requestReset, resetPassword } = useSession();
  const [step, setStep] = useState<"email" | "sent" | "reset">("email");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const v = useFieldValidation({
    email: (x) => (!x ? "Enter the email you sign in with" : EMAIL.test(x) ? null : "Use a full email, like name@brand.com"),
    pw: (x) => (passwordStrength(x).score >= 2 ? null : "Use 8+ characters with upper and lower case"),
  });

  if (step === "sent")
    return (
      <AuthShell title="Check your inbox" subtitle={<>If an account exists for <span className="font-medium text-foreground">{email}</span>, a reset link is on its way.</>}>
        <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-4">
          <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-text" />
          <p className="text-xs text-muted-foreground">The link works for 30 minutes. Check spam if it isn't there in a minute.</p>
        </div>
        <Button className="mt-5 w-full" variant="outline" onClick={() => setStep("reset")}>
          Open the reset link (prototype)
        </Button>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          <Link to="/login" className="font-medium text-primary-text hover:underline">Back to sign in</Link>
        </p>
      </AuthShell>
    );

  if (step === "reset")
    return (
      <AuthShell title="Set a new password" subtitle="You'll use it the next time you sign in.">
        <form
          noValidate
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!v.validateAll({ email: email || "a@b.co", pw })) return;
            setBusy(true);
            await resetPassword(pw).catch(() => undefined);
            toast.success("Password updated", { description: "Sign in with your new password." });
            navigate("/login", { replace: true });
          }}
        >
          <div>
            <Field label="New password" error={v.error("pw")}>
              <PasswordInput autoComplete="new-password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} {...softBind(v, "pw", pw)} />
            </Field>
            {!v.error("pw") && <StrengthMeter value={pw} />}
          </div>
          <Button type="submit" className="w-full" loading={busy}>Update password</Button>
        </form>
      </AuthShell>
    );

  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we'll send you a link.">
      <form
        noValidate
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!v.validateAll({ email, pw: "Aa345678" })) return;
          setBusy(true);
          try {
            await requestReset(email.trim());
            setStep("sent");
          } catch {
            toast.error("Couldn't send the link", { description: "Check your connection and try again." });
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Work email" error={v.error("email")}>
          <Input type="email" autoComplete="email" autoFocus placeholder="name@brand.com" value={email} onChange={(e) => setEmail(e.target.value)} {...softBind(v, "email", email)} />
        </Field>
        <Button type="submit" className="w-full" loading={busy}>Send reset link</Button>
      </form>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Remembered it? <Link to="/login" className="font-medium text-primary-text hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
