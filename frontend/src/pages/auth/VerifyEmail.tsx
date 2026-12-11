import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { MOCK_CODE, useSession } from "@/contexts/SessionContext";
import { toast } from "@/lib/toast";

export default function VerifyEmail() {
  const navigate = useNavigate();
  const { pending, verify, resend } = useSession();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(30);

  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  const submit = async (value = code) => {
    if (value.length < 6) return;
    setBusy(true);
    setError(null);
    try {
      await verify(value);
      navigate("/onboarding", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  };

  if (!pending) return <Navigate to="/signup" replace />;

  return (
    <AuthShell
      title="Check your inbox"
      subtitle={
        <>
          We sent a 6-digit code to <span className="font-medium text-foreground">{pending.email}</span>.
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="space-y-5"
      >
        <InputOTP
          maxLength={6}
          value={code}
          autoFocus
          onChange={(v) => {
            setCode(v);
            setError(null);
            if (v.length === 6) submit(v);
          }}
          aria-label="Verification code"
        >
          <InputOTPGroup className="gap-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <InputOTPSlot key={i} index={i} className="h-12 w-12 rounded-md border bg-field text-base font-medium first:rounded-md last:rounded-md" />
            ))}
          </InputOTPGroup>
        </InputOTP>
        {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
        <Button type="submit" className="w-full" loading={busy} disabled={code.length < 6}>
          Verify email
        </Button>
        <p className="rounded-md border border-dashed border-border px-3 py-2 text-2xs text-muted-foreground">
          Prototype: the code is <span className="font-mono font-medium text-foreground">{MOCK_CODE}</span>
        </p>
      </form>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Didn't get it? Check spam, or{" "}
        <button
          type="button"
          disabled={wait > 0}
          onClick={async () => {
            await resend();
            setWait(30);
            toast.success("New code sent", { description: `To ${pending.email}` });
          }}
          className="font-medium text-primary-text hover:underline disabled:cursor-default disabled:text-muted-foreground disabled:no-underline"
        >
          {wait > 0 ? `send a new one in ${wait}s` : "send a new code"}
        </button>
        . Wrong email?{" "}
        <Link to="/signup" className="font-medium text-primary-text hover:underline">
          Change it
        </Link>
      </p>
    </AuthShell>
  );
}
