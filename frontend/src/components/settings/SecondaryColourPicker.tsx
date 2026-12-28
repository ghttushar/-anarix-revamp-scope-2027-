import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { MockStateRow } from "@/components/settings/BillingFlowControls";
import { useColourMode, useHighContrast } from "@/lib/colourMode";
import { ratioText } from "@/lib/cvd/contrast";
import { SECONDARY_OPTIONS, readHex, readableTint, secondaryContrast, secondaryHex, setSecondary, setSecondaryOnIsland, useSecondary, type SecondaryId } from "@/lib/secondaryColour";
import { cn } from "@/lib/utils";

const Swatch = ({ hex, className }: { hex: string; className?: string }) => (
  <span aria-hidden className={cn("h-5 w-5 shrink-0 rounded-full border border-line-strong/50", className)} style={{ backgroundColor: hex }} />
);

/** The choices: the designed colour, ten relatives of it and your own. Each applies to the whole app at once. */
function SecondaryColourMenu() {
  const current = useSecondary();
  const hex = secondaryHex(current);
  const paused = [useColourMode() !== "standard", useHighContrast()].some(Boolean);
  const [text, setText] = useState(current.custom ?? hex);
  useEffect(() => {
    if (current.custom) setText((t) => (readHex(t) === current.custom ? t : (current.custom as string)));
  }, [current.custom]);
  const typed = readHex(text);
  const use = (value: string) => {
    setText(value);
    const next = readHex(value);
    if (next) setSecondary("custom", next);
  };
  const ratio = secondaryContrast(hex);

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-medium text-foreground">Secondary colour</p>
        <p className="text-xs text-muted-foreground">Table heads, fields, hover and selection, on every page.</p>
      </div>
      <RadioGroup value={current.id} onValueChange={(v) => (v === "custom" ? use(typed ?? hex) : setSecondary(v as SecondaryId))} className="grid grid-cols-2 gap-0.5" aria-label="Secondary colour">
        {SECONDARY_OPTIONS.map((o) => (
          <label key={o.id} title={o.hex} className={cn("flex h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-sm text-foreground transition-colors hover:bg-hover", o.id === "default" && "col-span-2")}>
            <RadioGroupItem value={o.id} />
            <Swatch hex={o.hex} className="h-6 w-9 rounded-md" />
            <span>{o.label}{o.id === "default" && <span className="text-muted-foreground"> · Default</span>}</span>
          </label>
        ))}
        <div className="col-span-2 flex h-9 items-center gap-2 px-2 text-sm text-foreground">
          <RadioGroupItem value="custom" id="secondary-custom" />
          <input
            type="color"
            aria-label="Pick your own colour"
            value={(typed ?? hex).toLowerCase()}
            onChange={(e) => use(e.target.value.toUpperCase())}
            className="h-6 w-9 shrink-0 cursor-pointer appearance-none overflow-hidden rounded-md border border-line-strong/50 bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-0 [&::-moz-color-swatch]:border-0"
          />
          <label htmlFor="secondary-custom" className="cursor-pointer">Custom</label>
          <Input
            aria-label="Your own colour, as a hex code"
            aria-invalid={!typed}
            value={text}
            spellCheck={false}
            maxLength={7}
            onChange={(e) => use(e.target.value)}
            className="ml-auto h-7 w-24 px-2 text-xs tabular-nums md:text-xs"
          />
        </div>
      </RadioGroup>
      {!typed ? (
        <p role="status" className="text-xs text-destructive-text">Enter a hex code, such as #D3DBF7.</p>
      ) : paused ? (
        <p role="status" className="text-xs text-muted-foreground">High contrast or a colour vision mode is on, and it uses its own colours. Turn it off in Preferences › General to see this one.</p>
      ) : ratio < 4.5 ? (
        <div role="status" className="space-y-1.5 text-xs text-muted-foreground">
          <p>In light mode, grey text on this colour is hard to read ({ratioText(ratio)}, needs 4.5:1).</p>
          <Button size="xs" variant="outline" onClick={() => use(readableTint(hex))}>Use a lighter tint</Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Dark mode uses a dark version of the same colour.</p>
      )}
    </div>
  );
}

/** The button: a round swatch on the action island, or the colour's name in Preferences › Developer. */
export function SecondaryColourButton({ island }: { island?: boolean }) {
  const current = useSecondary();
  const hex = secondaryHex(current);
  const name = current.id === "custom" ? hex : SECONDARY_OPTIONS.find((o) => o.id === current.id)?.label;
  return (
    <Popover>
      <PopoverTrigger asChild>
        {island ? (
          <button
            type="button"
            data-glide-tip="Secondary colour"
            aria-label={`Secondary colour: ${name}. Change`}
            className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-hover"
          >
            <Swatch hex={hex} className="border-2 border-primary" />
          </button>
        ) : (
          <Button size="sm" variant="outline" className="gap-2" aria-label={`Secondary colour: ${name}. Change`}>
            <Swatch hex={hex} className="h-4 w-4" />
            {name}
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent side={island ? "top" : "bottom"} align={island ? "center" : "end"} sideOffset={island ? 14 : 6} collisionPadding={12} className="z-[70] w-[340px]">
        <SecondaryColourMenu />
      </PopoverContent>
    </Popover>
  );
}

/** Preferences › Developer: the button, and whether it is on the action island too. */
export function SecondaryColourSetting() {
  const { onIsland } = useSecondary();
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-foreground">Secondary colour</h3>
          <p className="text-xs text-muted-foreground">Try another one on the whole app. It's kept on this browser only.</p>
        </div>
        <SecondaryColourButton />
      </div>
      <div className="rounded-lg border border-border">
        <MockStateRow
          title="Show on every page"
          hint="Keeps the button on the action island, so you can change the colour while looking at any page."
          checked={onIsland}
          onChange={setSecondaryOnIsland}
        />
      </div>
    </section>
  );
}
