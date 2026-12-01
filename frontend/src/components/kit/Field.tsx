import { cloneElement, isValidElement, useCallback, useId, useState, type ReactElement, type ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A form field (§10–11): a label that stays visible, an optional hint (format, e.g. "e.g. 0.75"), and the error right
 * next to the field, phrased as the fix. Wires id / aria-describedby / aria-invalid onto the single child control.
 *
 *   <Field label="Bid" hint="In dollars, e.g. 0.75" error={errors.bid}><Input … /></Field>
 */
export function Field({
  label,
  hint,
  error,
  children,
  className,
  labelClassName,
  inline = false,
  optional = false,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  children: ReactElement;
  className?: string;
  labelClassName?: string;
  /** Label beside the control instead of above it (dense rows). */
  inline?: boolean;
  optional?: boolean;
}) {
  const auto = useId();
  const id = (isValidElement(children) && (children.props as { id?: string }).id) || `f${auto}`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-error` : undefined;
  const describedBy = [errId, hintId, (children.props as { "aria-describedby"?: string })["aria-describedby"]].filter(Boolean).join(" ") || undefined;
  const control = cloneElement(children, { id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined } as Record<string, unknown>);

  return (
    <div className={cn(inline ? "flex items-center gap-2" : "space-y-1", className)} data-field>
      <label htmlFor={id} className={cn("block text-xs font-medium text-foreground", inline && "shrink-0", labelClassName)}>
        {label}
        {optional && <span className="ml-1 font-normal text-faint">optional</span>}
      </label>
      <div className={cn(inline && "min-w-0 flex-1")}>
        {control}
        {error ? (
          <p id={errId} className="mt-1 flex items-center gap-1 text-2xs text-destructive">
            <AlertCircle className="h-3 w-3 shrink-0" aria-hidden />
            {error}
          </p>
        ) : hint ? (
          <p id={hintId} className="mt-1 text-2xs text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Validation that waits for the user to finish (§11.4): a field is checked on blur or on submit, never mid-typing.
 * Once a field has shown an error, it re-checks as they type so the error clears the moment it's fixed.
 *
 *   const v = useFieldValidation({ email: (x) => (/@/.test(x) ? null : "Add an @ sign, like name@example.com") });
 *   <Field error={v.error("email")}><Input value={email} onChange={…} {...v.bind("email", email)} /></Field>
 *   on submit: if (!v.validateAll({ email })) return;
 */
export function useFieldValidation<K extends string>(rules: Record<K, (value: string) => string | null>) {
  const [errors, setErrors] = useState<Partial<Record<K, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<K, boolean>>>({});

  const check = useCallback((key: K, value: string) => {
    const msg = rules[key](value);
    setErrors((e) => ({ ...e, [key]: msg ?? undefined }));
    return !msg;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    error: (key: K) => errors[key] ?? null,
    bind: (key: K, value: string) => ({
      onBlur: () => {
        setTouched((t) => ({ ...t, [key]: true }));
        check(key, value);
      },
      // once it has shown an error, re-check while typing so the error clears the moment it's fixed
      onInput: (e: React.FormEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        if (touched[key] && errors[key]) check(key, e.currentTarget.value);
      },
    }),
    validateAll: (values: Record<K, string>) => {
      let ok = true;
      (Object.keys(rules) as K[]).forEach((k) => {
        if (!check(k, values[k] ?? "")) ok = false;
      });
      setTouched(Object.fromEntries(Object.keys(rules).map((k) => [k, true])) as Partial<Record<K, boolean>>);
      return ok;
    },
    clear: () => setErrors({}),
  };
}
