import type { ComponentType } from "react";
import { BarIconButton } from "@/components/bars";
import { AnxPause, AnxPlay, AnxStatus } from "@/components/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type StatusOption<T extends string = string> = {
  value: T;
  label: string;
  icon?: ComponentType<{ className?: string }>;
  /** "danger" options (End…) sit last, after a separator, in red. */
  tone?: "on" | "off" | "danger";
};

const ACTIVE_PAUSE: StatusOption<"active" | "paused">[] = [
  { value: "active", label: "Active", icon: AnxPlay, tone: "on" },
  { value: "paused", label: "Pause", icon: AnxPause, tone: "off" },
];

/**
 * The one Status bulk action, app-wide: a single "Status" (or Tracking, Schedule…) button opening the field's values,
 * instead of a button per value on the face. Dimmed until rows are ticked.
 */
export function StatusBulkAction<T extends string = "active" | "paused">({
  none, hint, dim, onSet, onSelect, options, name = "Status",
}: {
  none: boolean;
  hint?: string;
  dim?: string;
  /** Active / Pause shorthand: called with true for Active. */
  onSet?: (active: boolean) => void;
  /** With custom options: called with the picked value. */
  onSelect?: (value: T) => void;
  options?: StatusOption<T>[];
  name?: string;
}) {
  const opts = (options ?? ACTIVE_PAUSE) as StatusOption<string>[];
  const pick = (v: string) => (onSelect ? onSelect(v as T) : onSet?.(v === "active"));
  const main = opts.filter((o) => o.tone !== "danger");
  const danger = opts.filter((o) => o.tone === "danger");
  const item = (o: StatusOption<string>) => {
    const Icon = o.icon;
    return (
      <DropdownMenuItem key={o.value} onSelect={() => pick(o.value)} className={cn("gap-2 text-xs", o.tone === "danger" && "text-destructive focus:text-destructive")}>
        {Icon && <Icon className={cn("h-3.5 w-3.5", o.tone === "on" ? "text-positive-600" : o.tone === "danger" ? "text-destructive" : "text-muted-foreground")} />}
        {o.label}
      </DropdownMenuItem>
    );
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={none}>
        <BarIconButton data-write-action icon={AnxStatus} name={name} label={`Set ${name.toLowerCase()}`} hint={hint} aria-disabled={none || undefined} className={dim} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[140px]">
        {main.map(item)}
        {danger.length > 0 && <DropdownMenuSeparator />}
        {danger.map(item)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
