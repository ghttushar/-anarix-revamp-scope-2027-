import { useSearchParams } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { DESIGN_SYSTEM_PATH } from "@/components/design-system/theme";
import { cn } from "@/lib/utils";
import { DesignSystemSections } from "@/pages/design-system/DesignSystem";
import { SECTIONS } from "@/pages/design-system/registry";

/** Preferences › Design system: the same page as /design-system, one section at a time, in the app's own theme. */
export default function DesignSystemTab() {
  const [params, setParams] = useSearchParams();
  const section = SECTIONS.find((s) => s.id === params.get("section")) ?? SECTIONS[0];

  const pick = (id: string) => {
    setParams({ tab: "design-system", section: id }, { replace: true });
  };

  return (
    <div className="space-y-10">
      <div className="flex items-start justify-between gap-8">
        <nav aria-label="Design system sections" className="-mx-2.5 flex flex-wrap gap-1">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-current={s.id === section.id || undefined}
              onClick={() => pick(s.id)}
              className={cn(
                "rounded-md px-2.5 py-1.5 text-xs text-foreground transition-colors duration-press hover:bg-hover",
                s.id === section.id && "bg-selected font-medium text-primary-text",
              )}
            >
              {s.title}
            </button>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-4 pt-1.5 text-xs">
          <OutLink href={`${DESIGN_SYSTEM_PATH}/${section.id}`}>Open this section</OutLink>
          <OutLink href={DESIGN_SYSTEM_PATH}>Open everything</OutLink>
          <OutLink href="/design-inventory/design-system.html">Open the file</OutLink>
        </div>
      </div>
      <DesignSystemSections key={section.id} only={section.id} />
    </div>
  );
}

function OutLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-primary-text hover:underline">
      {children}
      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
    </a>
  );
}
