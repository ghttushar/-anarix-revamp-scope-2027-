import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { UNSAFE_LocationContext as LocationContext, UNSAFE_NavigationContext as NavigationContext, UNSAFE_RouteContext as RouteContext, NavigationType } from "react-router-dom";
import { cn } from "@/lib/utils";
import { pointing, SpecimenContext } from "./specimen-context";

/**
 * The building blocks of the design system page. A specimen is one real component in one state, under a small label.
 */

/** What to do to a component once it's drawn, to put it in the state being shown. */
export type Step =
  /** Click it (opens a menu, a dialog, a row…). A CSS selector, or `text=Label`. */
  | string
  | { hover: string }
  /** Rest the pointer on it, so its own tooltip opens. */
  | { tip: string }
  /** Pick files in a file input. */
  | { attach: string; files: [name: string, kilobytes: number][] }
  | { focus: string }
  | { type: string; value: string }
  /** Put the pointer inside it, at a fraction of its width and height (chart tooltips). */
  | { over: string; x: number; y: number }
  /** Double-click it (inline cell editors). */
  | { double: string }
  | { wait: number };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function find(root: HTMLElement, q: string): HTMLElement | null {
  if (!q.startsWith("text=")) return root.querySelector<HTMLElement>(q);
  const text = q.slice(5).toLowerCase();
  const all = Array.from(root.querySelectorAll<HTMLElement>("button, a, [role=button], [role=menuitem], [role=tab], [role=option], label, summary"));
  return (
    all.find((e) => e.textContent?.trim().toLowerCase() === text) ??
    all.find((e) => e.textContent?.trim().toLowerCase().startsWith(text)) ??
    all.find((e) => e.textContent?.toLowerCase().includes(text)) ??
    null
  );
}

/** Waits for the target to be there (surfaces open a moment after the click that opens them). */
async function until(root: HTMLElement, q: string, alive: () => boolean) {
  for (let i = 0; i < 25 && alive(); i++) {
    const el = find(root, q);
    if (el) return el;
    await sleep(40);
  }
  return null;
}

function press(el: HTMLElement) {
  // Menus open on pointer down; everything else opens on click.
  const menu = el.getAttribute("aria-haspopup") === "menu";
  if (menu) el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0 }));
  else if (typeof el.click === "function") el.click();
  else (el as Element).dispatchEvent(new MouseEvent("click", { bubbles: true })); // SVG shapes have no click()
}

async function run(root: HTMLElement, steps: Step[], alive: () => boolean, label: string) {
  for (const step of steps) {
    if (!alive()) return;
    if (typeof step === "object" && "wait" in step) {
      await sleep(step.wait);
      continue;
    }
    const q = typeof step === "string" ? step : "hover" in step ? step.hover : "tip" in step ? step.tip : "attach" in step ? step.attach : "focus" in step ? step.focus : "double" in step ? step.double : "over" in step ? step.over : step.type;
    const el = await until(root, q, alive);
    if (!alive()) return;
    if (!el) {
      if (import.meta.env.DEV) console.warn(`[design system] "${label}": nothing matches ${q}`);
      return;
    }
    if (typeof step === "string") press(el);
    else if ("hover" in step) {
      el.classList.add("is-hover");
      el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })); // React's onMouseEnter
    } else if ("tip" in step) {
      el.classList.add("is-hover");
      const surfaces = () => root.querySelector("[data-ds-host]")?.childElementCount ?? 0;
      const before = surfaces();
      pointing.now += 1;
      el.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" })); // Radix tooltips open on this
      el.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
      for (let i = 0; i < 80 && alive() && surfaces() === before; i++) await sleep(40); // tooltips wait a moment before they open
      await sleep(100);
      pointing.now -= 1;
    } else if ("attach" in step) {
      const picked = new DataTransfer();
      step.files.forEach(([file, kb]) => picked.items.add(new File([new Uint8Array(kb * 1024)], file)));
      (el as HTMLInputElement).files = picked.files;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    } else if ("focus" in step) {
      el.classList.add("is-focus");
      el.dispatchEvent(new FocusEvent("focusin", { bubbles: true })); // React's onFocus
    }
    else if ("over" in step) {
      const r = el.getBoundingClientRect();
      const at = { bubbles: true, clientX: r.left + r.width * step.x, clientY: r.top + r.height * step.y };
      el.dispatchEvent(new MouseEvent("mouseover", at));
      el.dispatchEvent(new MouseEvent("mousemove", at));
    } else if ("double" in step) el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
    else if ("type" in step) {
      const input = el as HTMLInputElement;
      const kind = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
      Object.getOwnPropertyDescriptor(kind.prototype, "value")?.set?.call(input, step.value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    await sleep(60);
  }
}

/** Anything inside believes it is on `path` (and reads `params` from it); links and tab changes never leave the design system page. */
export function At({ path, params, children }: { path: string; params?: Record<string, string>; children: ReactNode }) {
  const nav = useContext(NavigationContext);
  const [pathname, search = ""] = path.split("?");
  const navigation = useMemo(() => {
    const stay = () => undefined;
    return { ...nav, navigator: { ...nav.navigator, createHref: nav.navigator.createHref, push: stay, replace: stay, go: stay } };
  }, [nav]);
  const location = useMemo(
    () => ({ location: { pathname, search: search && `?${search}`, hash: "", state: null, key: pathname }, navigationType: NavigationType.Pop }),
    [pathname, search],
  );
  const route = useContext(RouteContext);
  const matched = useMemo(
    () => (params ? { ...route, matches: [{ params, pathname, pathnameBase: pathname, route: {} }] } : route),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [route, pathname, JSON.stringify(params)],
  );
  return (
    <NavigationContext.Provider value={navigation}>
      <LocationContext.Provider value={location}>
        <RouteContext.Provider value={matched}>{children}</RouteContext.Provider>
      </LocationContext.Provider>
    </NavigationContext.Provider>
  );
}

export interface SpecimenProps {
  /** The component's name, and its state when that's what is being shown ("Dropdown chip · Open"). */
  name: string;
  /** One line under the name: where it's used, or what the state means. */
  note?: string;
  /** Marks parts of pages that are hidden in the app today. */
  preview?: boolean;
  /** Steps that put the component in its state. */
  open?: Step | Step[];
  /** Show only what opened (a menu, a dialog), not the thing that opened it. */
  surfaceOnly?: boolean;
  /** Tooltips and hover cards inside show open. */
  tips?: boolean;
  /** The app address the component believes it's on. */
  at?: string;
  /** The parts of that address the component reads (`/x/:id`). */
  params?: Record<string, string>;
  /** Takes the full width of the group. */
  wide?: boolean;
  /** Sits on a card, like it does in the app (for parts that have no surface of their own). */
  onCard?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/** One real component in one state. Menus, dialogs and tooltips it opens are drawn right under it, and stay open. */
export function Specimen({ name, note, preview, open, surfaceOnly, tips, at, params, wide, onCard, className, style, children }: SpecimenProps) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const steps = useRef(open);
  steps.current = open;

  useEffect(() => {
    if (!host || !root.current || !steps.current) return;
    let live = true;
    const box = root.current;
    box.setAttribute("data-ds-busy", ""); // the export waits until no sample is still being set up
    const list = Array.isArray(steps.current) ? steps.current : [steps.current];
    // a frame later, so a component's own effects have settled
    const t = window.setTimeout(() => void run(box, list, () => live, name).finally(() => box.removeAttribute("data-ds-busy")), 60);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [host, name]);

  const value = useMemo(() => (host ? { host, tips } : null), [host, tips]);
  const body = value && <SpecimenContext.Provider value={value}>{children}</SpecimenContext.Provider>;

  return (
    <figure data-ds-specimen={name} className={cn("m-0 min-w-0 max-w-full", wide && "w-full basis-full")}>
      <figcaption data-ds-label className="mb-2">
        <span className="flex items-center gap-2 text-2xs font-medium text-muted-foreground">
          {name}
          {preview && <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-foreground">Preview</span>}
        </span>
        {note && <span className="mt-0.5 block max-w-[64ch] text-2xs text-faint">{note}</span>}
      </figcaption>
      <div ref={root} className={cn("relative", className)} style={style}>
        <div data-ds-trigger className={cn(onCard && "rounded-lg bg-card p-4 shadow-e1", surfaceOnly && "ds-trigger-hidden")}>
          {at ? <At path={at} params={params}>{body}</At> : body}
        </div>
        <div ref={setHost} data-ds-host className={cn(!surfaceOnly && "ds-host-under")} />
      </div>
    </figure>
  );
}

/** A titled group of specimens that belong together. They sit side by side and wrap. */
export function Group({ title, note, children, className }: { title: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section data-ds-group={title} className="space-y-4">
      <header>
        <h3 className="font-heading text-base font-semibold text-foreground">{title}</h3>
        {note && <p className="mt-0.5 max-w-[72ch] text-xs text-muted-foreground">{note}</p>}
      </header>
      <div className={cn("flex flex-wrap items-start gap-x-8 gap-y-6", className)}>{children}</div>
    </section>
  );
}

/** One component across its states, as a row of labelled cells. Each cell names what to freeze on it. */
export function StateRow({ name, states }: { name: string; states: { state: string; open?: Step | Step[]; tips?: boolean; node: ReactNode }[] }) {
  return (
    <div data-ds-states={name} className="w-full">
      <p className="mb-2 text-xs font-medium text-foreground">{name}</p>
      <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
        {states.map((s) => (
          <Specimen key={s.state} name={s.state} open={s.open} tips={s.tips}>
            {s.node}
          </Specimen>
        ))}
      </div>
    </div>
  );
}

/** A fixed piece of window: anything `fixed` or full height inside stays inside it. */
export function Frame({ width, height, children, className }: { width: number | string; height: number | string; children: ReactNode; className?: string }) {
  return (
    <div data-ds-frame className={cn("relative overflow-hidden rounded-lg border border-border bg-background", className)} style={{ width, height, contain: "layout paint" }}>
      {children}
    </div>
  );
}

/** Holds a value for a controlled component, so specimens stay usable. */
export function Live<T>({ value, children }: { value: T; children: (value: T, set: (next: T) => void) => ReactNode }) {
  const [v, set] = useState<T>(value);
  return <>{children(v, (next) => set(() => next))}</>;
}
