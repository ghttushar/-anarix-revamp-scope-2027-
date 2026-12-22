import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronDown, Eye } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PROFILES, profileOf, type Profile } from "@/lib/cvd/matrices";
import { liftSimulation, setProfile, useColourVision } from "@/lib/cvd/store";
import { cn } from "@/lib/utils";

/**
 * On the action island while a colour vision simulation is on: which one, a menu to change or end it, and an eye to
 * hold for normal vision. Renders nothing in normal vision. `standalone` is for pages without the island;
 * `aboveFooter` clears the action bar those flows keep at the bottom.
 */
export function SimulationChip({ standalone, aboveFooter }: { standalone?: boolean; aboveFooter?: boolean }) {
  const { profile } = useColourVision();
  const navigate = useNavigate();
  const [held, setHeld] = useState(false);

  useEffect(() => {
    liftSimulation(held);
    if (!held) return;
    // letting go anywhere (or leaving the window) ends it
    const end = () => setHeld(false);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("blur", end);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", end);
      liftSimulation(false);
    };
  }, [held]);

  if (!profile) return null;
  const chip = (
    <div className="flex items-center" data-simulation-chip>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Colour vision: ${profileOf(profile).label}. Change`}
            className="flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-foreground transition-colors hover:bg-hover"
          >
            {held ? "Normal vision" : profileOf(profile).label}
            <ChevronDown className="h-3 w-3 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="center" className="w-56">
          <DropdownMenuRadioGroup value={profile} onValueChange={(v) => setProfile(v === "normal" ? null : (v as Profile))}>
            <DropdownMenuRadioItem value="normal">Normal vision</DropdownMenuRadioItem>
            {PROFILES.map((p) => (
              <DropdownMenuRadioItem key={p.id} value={p.id}>
                {p.label}
                {/* a tick as well as the colour */}
                {p.id === profile && <Check aria-hidden className="ml-1.5 h-3.5 w-3.5" />}
                <span className="ml-auto pl-3 text-xs text-muted-foreground">{p.plain}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => navigate("/settings/appearance?tab=developer")}>Developer settings</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <button
        type="button"
        aria-label="Hold to see normal vision"
        aria-pressed={held}
        title="Hold to see normal vision"
        onPointerDown={() => setHeld(true)}
        onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); setHeld(true); } }}
        onKeyUp={() => setHeld(false)}
        onBlur={() => setHeld(false)}
        onContextMenu={(e) => e.preventDefault()}
        className={cn("flex h-7 w-7 touch-none items-center justify-center rounded-full transition-colors", held ? "bg-selected text-primary-text" : "text-muted-foreground hover:bg-hover hover:text-foreground")}
      >
        <Eye className="h-4 w-4" />
      </button>
    </div>
  );
  if (!standalone) return chip;
  return (
    <div className="fixed left-1/2 z-[60] -translate-x-1/2" style={{ bottom: aboveFooter ? "80px" : "var(--island-bottom, 24px)" }}>
      {/* data-island: toasts rise from behind this pill, as they do from the action island. On an inner element, because
          the toaster animates its transform. */}
      <div data-island className="rounded-full border-2 border-primary/40 bg-card px-1.5 py-1 shadow-lg">{chip}</div>
    </div>
  );
}
