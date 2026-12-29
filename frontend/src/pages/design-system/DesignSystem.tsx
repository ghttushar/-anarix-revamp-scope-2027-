import { Component, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { AnarixLogo } from "@/components/branding/AnarixLogo";
import { drawing } from "@/components/charts/drawing";
import { SampleSession } from "@/components/design-system/SampleSession";
import { At } from "@/components/design-system/Specimen";
import { installForcedStates } from "@/components/design-system/forceStates";
import { installQuietFocus } from "@/components/design-system/quietFocus";
import { installQuietScroll } from "@/components/design-system/quietScroll";
import { DESIGN_SYSTEM_PATH } from "@/components/design-system/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";
import { SECTIONS, type DesignSection } from "./registry";
import "@/components/design-system/design-system.css";

/** One section failing to draw must not take the page down with it. */
class Guard extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return <p data-ds-failed={this.props.name} className="text-xs text-destructive">{this.props.name} couldn't be drawn.</p>;
    return this.props.children;
  }
}

/**
 * The design system's content: one section, or all of them. Sections are drawn one after another so the page stays
 * responsive; `data-ds-ready` appears once everything is on it (the export script waits for that).
 */
export function DesignSystemSections({ only }: { only?: string }) {
  const list = only ? SECTIONS.filter((s) => s.id === only) : SECTIONS;
  const [shown, setShown] = useState(1);
  const [ready, setReady] = useState(false);

  // before the first specimen draws: hover looks on demand, no focus stealing, no scroll listening, and charts already drawn
  const [installed, setInstalled] = useState(false);
  useLayoutEffect(() => {
    installForcedStates();
    const undo = [installQuietFocus(), installQuietScroll()];
    drawing.on = false;
    setInstalled(true);
    return () => { drawing.on = true; undo.forEach((f) => f()); };
  }, []);

  useEffect(() => {
    if (!installed) return;
    const t = window.setTimeout(() => (shown < list.length ? setShown((n) => n + 1) : setReady(true)), shown < list.length ? 60 : 2500);
    return () => window.clearTimeout(t);
  }, [installed, shown, list.length]);

  if (!installed) return null;
  return (
    <div data-ds-ready={ready || undefined} className="space-y-20">
      <SampleSession>
        <At path="/profitability/dashboard">
          {list.slice(0, shown).map((s) => (
            <SectionBlock key={s.id} section={s} />
          ))}
        </At>
      </SampleSession>
    </div>
  );
}

function SectionBlock({ section: { id, title, note, Component: Body } }: { section: DesignSection }) {
  return (
    <article id={id} data-ds-section={id} className="mb-20 scroll-mt-6 last:mb-0">
      <header className="mb-8 border-b border-border pb-4">
        <h2 className="font-heading text-2xl font-semibold text-foreground">{title}</h2>
        <p className="mt-1 max-w-[72ch] text-xs text-muted-foreground">{note}</p>
      </header>
      <Guard name={title}>
        <div className="space-y-14">
          <Body />
        </div>
      </Guard>
    </article>
  );
}

const linkClass = "rounded-md px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-hover";

/** The standalone page: /design-system, or one section at /design-system/:section. No sign-in, no app around it. */
export default function DesignSystem() {
  const { section } = useParams<{ section?: string }>();
  const { resolvedTheme, setTheme } = useTheme();
  const known = SECTIONS.find((s) => s.id === section);

  useEffect(() => {
    const before = document.title;
    document.title = known ? `${known.title} · Anarix design system` : "Anarix design system";
    return () => {
      document.title = before;
    };
  }, [known]);

  const pickTheme = (theme: "light" | "dark") => {
    const url = new URL(window.location.href);
    url.searchParams.set("theme", theme);
    window.history.replaceState(window.history.state, "", url);
    setTheme(theme);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* <main>, because the app's own card and table styles apply inside <main> */}
      <main className="mx-auto w-full max-w-[1680px] px-10 pb-24 pt-10">
        <header className="mb-14 space-y-6">
          <div className="flex items-end justify-between gap-6">
            <div>
              <AnarixLogo className="h-7 w-auto" />
              <h1 className="mt-4 font-heading text-3xl font-semibold text-foreground">Design system</h1>
            </div>
            <div className="flex items-center gap-1" data-ds-chrome>
              {(["light", "dark"] as const).map((t) => (
                <button key={t} type="button" aria-pressed={resolvedTheme === t} onClick={() => pickTheme(t)} className={cn(linkClass, "capitalize", resolvedTheme === t && "bg-selected font-medium text-primary-text")}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <nav aria-label="Sections" className="-mx-2.5 flex flex-wrap gap-1" data-ds-chrome>
            <a href={DESIGN_SYSTEM_PATH} className={cn(linkClass, !known && "bg-selected font-medium text-primary-text")}>Everything</a>
            {SECTIONS.map((s) => (
              <a key={s.id} href={`${DESIGN_SYSTEM_PATH}/${s.id}`} className={cn(linkClass, known?.id === s.id && "bg-selected font-medium text-primary-text")}>{s.title}</a>
            ))}
          </nav>
        </header>
        <DesignSystemSections key={known?.id ?? "all"} only={known?.id} />
      </main>
    </div>
  );
}
