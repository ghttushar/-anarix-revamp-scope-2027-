import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Mail, MessageSquare, Phone } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/kit/Field";
import { useBilling } from "@/contexts/BillingContext";
import { mockRequest } from "@/lib/mockApi";
import { cn } from "@/lib/utils";

type Contact = "email" | "call" | "chat";
const CONTACTS: { id: Contact; label: string; icon: typeof Mail }[] = [
  { id: "email", label: "Email", icon: Mail },
  { id: "call", label: "A call", icon: Phone },
  { id: "chat", label: "Chat here", icon: MessageSquare },
];

/**
 * Talk to our team, in the app: a side panel (so whatever you were doing stays open behind it) with the message
 * already started from what you told us, how you'd like us to reach you, and Send. Then a calm "we've got it".
 */
export function SupportPanel({
  open,
  onOpenChange,
  topic,
  prefill,
  onSent,
}: {
  onSent?: () => void;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** "Billing question", "Enterprise plan", "Before you cancel". */
  topic: string;
  prefill?: string;
}) {
  const { details } = useBilling();
  const [message, setMessage] = useState(prefill ?? "");
  const [contact, setContact] = useState<Contact>("email");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (open) { setMessage(prefill ?? ""); setContact("email"); setError(null); setSent(false); }
  }, [open, prefill]);

  const send = async () => {
    if (message.trim().length < 10) return setError("Tell us a little more so the right person picks it up");
    setSending(true);
    try {
      await mockRequest(undefined, 900);
      setSent(true);
      onSent?.();
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !sending && onOpenChange(o)}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
        {sent ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <CheckCircle2 className="mb-3 h-10 w-10 text-success" />
            <SheetTitle>We've got it</SheetTitle>
            <SheetDescription className="mt-1">
              {contact === "call" ? "We'll call you" : contact === "chat" ? "We'll reply right here" : `We'll reply to ${details.email}`} in about 2 hours, on weekdays.
              Nothing about your plan changes in the meantime.
            </SheetDescription>
            <Button className="mt-6" onClick={() => onOpenChange(false)}>Done</Button>
          </div>
        ) : (
          <>
            <SheetHeader>
              <SheetTitle>Talk to our team</SheetTitle>
              <SheetDescription className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> Replies in about 2 hours · {topic}</SheetDescription>
            </SheetHeader>
            <div className="mt-4 flex-1 space-y-4 overflow-y-auto">
              <Field label="What can we help with?" error={error}>
                <Textarea
                  rows={7}
                  value={message}
                  onChange={(e) => { setMessage(e.target.value); setError(null); }}
                  placeholder="Tell us what's going on"
                />
              </Field>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-foreground">How should we reach you?</p>
                <div role="radiogroup" aria-label="How should we reach you" className="grid grid-cols-3 gap-2">
                  {CONTACTS.map((c) => {
                    const on = c.id === contact;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setContact(c.id)}
                        className={cn(
                          "flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs transition-colors",
                          on ? "border-primary bg-primary-tint text-foreground ring-1 ring-primary/40" : "border-border text-muted-foreground hover:bg-hover",
                        )}
                      >
                        <c.icon className="h-4 w-4" /> {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <SheetFooter className="mt-4 gap-2 sm:gap-0">
              <Button variant="text" onClick={() => onOpenChange(false)} disabled={sending}>Not now</Button>
              <Button onClick={send} loading={sending}>Send to our team</Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
