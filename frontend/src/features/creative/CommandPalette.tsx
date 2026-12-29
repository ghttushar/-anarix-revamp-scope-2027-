import { useState, useEffect, useCallback, useRef, createContext, useContext } from "react";
import { isPreviewUrl, usePreviewPages } from "@/lib/previewPages";
import { useNavigate } from "react-router-dom";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { LayoutDashboard, TrendingUp, FileText, MapPin, Megaphone, Target, Package, Brain, Search, Clock, Settings, Sparkles, Plus, RefreshCw, Download, BellRing, Wand2, ScanEye } from "lucide-react";
import { useAan } from "@/components/aan";
import { useSpecimen } from "@/components/design-system/specimen-context";
import { aanShortcutKeys, formatKeyCombo } from "@/features/shortcuts/shortcutRegistry";

interface CommandPaletteContextType {
  open: () => void;
  close: () => void;
  isOpen: boolean;
}

const CommandPaletteContext = createContext<CommandPaletteContextType | null>(null);

export function useCommandPalette() {
  const context = useContext(CommandPaletteContext);
  if (!context) {
    throw new Error("useCommandPalette must be used within CommandPalette");
  }
  return context;
}

const pages = [
  { name: "Glance", url: "/glance", icon: ScanEye, keywords: ["nuggets", "widgets", "home", "dashboard"] },
  { name: "Signals", url: "/signals", icon: BellRing, keywords: ["alerts", "meetings", "work-station", "tasks"] },
  { name: "Dashboard", url: "/profitability/dashboard", icon: LayoutDashboard, keywords: ["home", "overview"] },
  { name: "Trends", url: "/profitability/trends", icon: TrendingUp, keywords: ["analytics", "chart"] },
  { name: "Profit & Loss", url: "/profitability/pnl", icon: FileText, keywords: ["pnl", "finance"] },
  { name: "Geographical Data", url: "/profitability/geo", icon: MapPin, keywords: ["map", "region", "state"] },
  { name: "Campaign Manager", url: "/advertising/campaigns", icon: Megaphone, keywords: ["ads", "advertising"] },
  { name: "Campaign Creator", url: "/advertising/campaign-creator", icon: Wand2, keywords: ["create", "new campaign", "launch"] },
  { name: "Impact Analysis", url: "/advertising/impact", icon: Target, keywords: ["performance"] },
  { name: "Products", url: "/catalog/products", icon: Package, keywords: ["catalog", "inventory"] },
  { name: "Brand SOV", url: "/bi/brand-sov", icon: Brain, keywords: ["share of voice", "intelligence"] },
  { name: "Keyword Tracker", url: "/bi/keyword-tracker", icon: Search, keywords: ["seo", "keywords"] },
  { name: "Day Parting", url: "/dayparting/hourly", icon: Clock, keywords: ["schedule", "time"] },
  { name: "Settings", url: "/settings/appearance", icon: Settings, keywords: ["preferences", "theme"] },
  { name: "Interface size", url: "/settings/appearance?tab=general", icon: Settings, keywords: ["text size", "font size", "zoom", "bigger", "larger", "smaller"] },
  { name: "Colour mode", url: "/settings/appearance?tab=general", icon: Settings, keywords: ["accessibility", "high contrast", "colour blind", "color blind", "patterns", "protanopia", "deuteranopia", "tritanopia"] },
  { name: "Accounts", url: "/settings/accounts", icon: Settings, keywords: ["connect", "marketplace"] },
  { name: "Logs", url: "/settings/logs", icon: Settings, keywords: ["change log", "history", "audit", "edits"] },
];

const quickActions = [
  { name: "New Campaign", action: "new-campaign", icon: Plus, keywords: ["create", "add"] },
  { name: "Sync Data", action: "sync", icon: RefreshCw, keywords: ["refresh", "update"] },
  { name: "Export Report", action: "export", icon: Download, keywords: ["download", "pdf"] },
  { name: "Ask Ann AI", action: "aan", icon: Sparkles, keywords: ["ai", "help", "question"] },
];

export function CommandPalette({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const { openPanel, openAan } = useAan();
  const previewPages = usePreviewPages();
  const shownPages = previewPages ? pages : pages.filter((p) => !isPreviewUrl(p.url));
  const openAanRef = useRef(openAan);
  openAanRef.current = openAan;

  const sample = !!useSpecimen(); // a sample of the menu leaves the shortcuts to the real one
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  // Listen for Cmd+K or Ctrl+K
  useEffect(() => {
    if (sample) return;
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsOpen((open) => !open);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [sample]);

  // ⌘J (Ctrl+J on Windows), or the user's own binding: open the Ann side panel from anywhere.
  useEffect(() => {
    if (sample) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const want = aanShortcutKeys().join("+").toLowerCase();
      if (formatKeyCombo(e).join("+").toLowerCase() !== want) return;
      e.preventDefault();
      setIsOpen(false);
      openAanRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sample]);

  const handleSelect = (value: string) => {
    // Check if it's a page
    const page = pages.find(p => p.url === value);
    if (page) {
      navigate(page.url);
      close();
      return;
    }

    // Check if it's an action
    const action = quickActions.find(a => a.action === value);
    if (action) {
      switch (action.action) {
        case "aan":
          openPanel();
          break;
        case "sync":
          // Trigger sync
          console.log("Syncing data...");
          break;
        case "export":
          // Trigger export
          console.log("Exporting report...");
          break;
        case "new-campaign":
          navigate("/advertising/campaign-creator");
          break;
      }
      close();
    }
  };

  return (
    <CommandPaletteContext.Provider value={{ open, close, isOpen }}>
      {children}
      
      <CommandDialog open={isOpen} onOpenChange={setIsOpen}>
        <Command className="rounded-lg border shadow-md">
          <CommandInput placeholder="Type a command or search..." />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            
            <CommandGroup heading="Quick Actions">
              {quickActions.map((action) => (
                <CommandItem
                  key={action.action}
                  value={action.action}
                  onSelect={handleSelect}
                  className="gap-2"
                >
                  <action.icon className="h-4 w-4" />
                  <span>{action.name}</span>
                  {action.action === "aan" && (
                    <span className="ml-auto text-xs text-muted-foreground">AI Assistant</span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
            
            <CommandSeparator />
            
            <CommandGroup heading="Pages">
              {shownPages.map((page) => (
                <CommandItem
                  key={page.name}
                  value={page.url}
                  onSelect={handleSelect}
                  keywords={page.keywords}
                  className="gap-2"
                >
                  <page.icon className="h-4 w-4" />
                  <span>{page.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
          
          <div className="border-t border-border px-3 py-2 text-xs text-muted-foreground flex items-center justify-between">
            <span>Press <kbd className="px-1.5 py-0.5 rounded bg-muted font-mono">↵</kbd> to select</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-muted font-mono">esc</kbd> to close</span>
          </div>
        </Command>
      </CommandDialog>
    </CommandPaletteContext.Provider>
  );
}
