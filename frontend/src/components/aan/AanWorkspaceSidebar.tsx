import { useState, useMemo } from "react";
import { usePreviewPages } from "@/lib/previewPages";
import { FileText, Search, Palette, Bot, Plus, ChevronDown, ChevronRight, ChevronsUpDown, Check } from "lucide-react";
import { NavPin, useNavPeek } from "@/components/layout/navPeek";
import { AanGlyph } from "./AanGlyph";
import { cn } from "@/lib/utils";
import { SearchField } from "@/components/bars";
import { useNavigate } from "react-router-dom";
import { useAccounts } from "@/contexts/AccountContext";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAan, FilterType } from "./AanContext";
import { useSpecimen } from "@/components/design-system/specimen-context";
import { format, isToday, isYesterday, isThisWeek, isThisMonth } from "date-fns";

interface FilterSection {
  id: FilterType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const filterSections: FilterSection[] = [
  { id: "reports", label: "Reports", icon: FileText },
  { id: "audit", label: "Audit", icon: Search },
  { id: "creative", label: "Creative", icon: Palette },
  { id: "agent", label: "Agent", icon: Bot },
];

const PIN_KEY = "anx:ann-nav-pinned";

export function AanWorkspaceSidebar() {
  const {
    conversations, currentConversation, activeFilter, setActiveFilter,
    startNewConversation, selectConversation,
  } = useAan();
  const navigate = useNavigate();
  // "Creative" opens Creative Lab, a preview page: hidden unless preview pages are on (Preferences › Developer).
  const previewPages = usePreviewPages();
  const sections = previewPages ? filterSections : filterSections.filter((s) => s.id !== "creative");
  const [searchQuery, setSearchQuery] = useState("");
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(true);
  // the history search lives behind an icon on the "Chat History" row; open, it takes the row's place
  const [searchOpen, setSearchOpen] = useState(false);
  // pinned open or folded to the icon rail: the app nav's own pin and hover-open, remembered in this browser
  const sample = !!useSpecimen(); // the design system page neither reads nor changes what this browser remembers
  const [pinned, setPinned] = useState(() => { if (sample) return true; try { return localStorage.getItem(PIN_KEY) !== "false"; } catch { return true; } });
  const togglePin = () => {
    if (!sample) try { localStorage.setItem(PIN_KEY, String(!pinned)); } catch { /* storage blocked: it just isn't remembered */ }
    setPinned(!pinned);
  };
  const { peek, compact, hold, rail } = useNavPeek(!pinned, currentConversation?.id);

  const filteredConversations = useMemo(() => {
    let filtered = conversations;
    if (activeFilter !== "all") filtered = filtered.filter(c => c.type === activeFilter);
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(c => c.title.toLowerCase().includes(query));
    }
    return filtered;
  }, [conversations, activeFilter, searchQuery]);

  const groupedConversations = useMemo(() => {
    const groups: Record<string, typeof filteredConversations> = {
      today: [], yesterday: [], thisWeek: [], thisMonth: [], older: [],
    };
    filteredConversations.forEach(conv => {
      const date = new Date(conv.updatedAt);
      if (isToday(date)) groups.today.push(conv);
      else if (isYesterday(date)) groups.yesterday.push(conv);
      else if (isThisWeek(date)) groups.thisWeek.push(conv);
      else if (isThisMonth(date)) groups.thisMonth.push(conv);
      else groups.older.push(conv);
    });
    return groups;
  }, [filteredConversations]);

  const dateGroupLabels: Record<string, string> = {
    today: "Today", yesterday: "Yesterday", thisWeek: "This Week", thisMonth: "This Month", older: "Older",
  };

  const compactRail = (
      <>
        {/* The rail: hovering opens the nav, and the glyph pins it open. */}
        <div className="flex h-14 shrink-0 items-center justify-center">
          <button type="button" onClick={togglePin} aria-label="Expand sidebar" className="flex items-center justify-center rounded-md">
            <AanGlyph className="h-6 w-6 aan-gradient-text" staticEyes />
          </button>
        </div>

        {/* New chat icon */}
        <div className="flex justify-center py-1">
          <button
            onClick={() => startNewConversation()}
            className="flex items-center justify-center h-8 w-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors cursor-pointer"
            title="New chat"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* Filter icons */}
        <div className="flex-1 py-2 space-y-1">
          {sections.map(section => {
            const Icon = section.icon;
            const isActive = activeFilter === section.id;
            return (
              <div key={section.id} className="flex justify-center">
                <button
                  onClick={() => (section.id === "creative" ? navigate("/catalog/creative-lab") : setActiveFilter(isActive ? "all" : section.id))}
                  className={cn(
                    "flex items-center justify-center h-8 w-8 rounded-md transition-colors cursor-pointer",
                    isActive ? "bg-selected text-primary-text" : "text-sidebar-foreground hover:bg-sidebar-accent"
                  )}
                  title={section.label}
                >
                  <Icon className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      </>
  );

  // Same rows as the app's left nav: 14px text, 6px rows, the nav's hover wash, and its selected look (tint + primary bar).
  const row = "flex w-full items-center gap-2.5 rounded-md px-3 py-1.5 text-sm transition-colors cursor-pointer";

  const fullNav = (
    <>
      {/* Header: Ann left, pin right (matches AppSidebar) */}
      <div className="flex h-14 shrink-0 items-center justify-between pl-4 pr-2.5">
        <div className="flex items-center gap-2">
          <AanGlyph className="h-5 w-5 aan-gradient-text" staticEyes />
          <span className="font-aan text-aan aan-gradient-text font-bold">Ann</span>
        </div>
        <NavPin peek={peek} onToggle={togglePin} />
      </div>

      {/* Sub-account: which store Ann answers about */}
      <div className="px-2 pb-1.5">
        <StoreSwitcher onOpenChange={hold} />
      </div>

      {/* New chat: a nav row, not a big button */}
      <div className="px-2 pb-1">
        <button onClick={() => startNewConversation()} className={cn(row, "font-medium text-primary-text hover:bg-sidebar-accent")}>
          <Plus className="h-4 w-4 shrink-0" />
          New chat
        </button>
      </div>

      <div className="mx-3 border-t border-border/30" />

      {/* Filter Sections */}
      <div className="px-2 py-1 space-y-px">
        {sections.map(section => {
          const Icon = section.icon;
          const isActive = activeFilter === section.id;
          return (
            <button
              key={section.id}
              onClick={() => (section.id === "creative" ? navigate("/catalog/creative-lab") : setActiveFilter(isActive ? "all" : section.id))}
              className={cn(
                row,
                isActive ? "bg-selected text-primary-text border-l-2 border-primary pl-[10px] hover:!bg-selected" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{section.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mx-3 border-t border-border/30" />

      {/* Chat History Section */}
      <div className="flex-1 flex flex-col min-h-0">
        {searchOpen ? (
          <div
            className="flex h-9 items-center px-3"
            // clicking away from an empty search folds it back into the icon
            onFocus={() => hold(true)}
            onBlur={(e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
              hold(false);
              if (!searchQuery) setSearchOpen(false);
            }}
            onKeyDown={(e) => { if (e.key === "Escape") { hold(false); setSearchOpen(false); } }}
          >
            <SearchField size="fill" autoFocus ariaLabel="Search history" placeholder="Search history..." value={searchQuery} onChange={setSearchQuery} />
          </div>
        ) : (
          <div className="mx-1 flex h-9 items-center gap-0.5 pr-2">
            <button
              onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
              className="flex min-w-0 flex-1 items-center justify-between rounded-md px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <span>Chat History</span>
              {isHistoryExpanded ? <ChevronDown className="h-3 w-3 opacity-50" /> : <ChevronRight className="h-3 w-3 opacity-50" />}
            </button>
            <button
              type="button"
              aria-label="Search history"
              title="Search history"
              onClick={() => { setIsHistoryExpanded(true); setSearchOpen(true); }}
              className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {isHistoryExpanded && (
          <>

            <ScrollArea className="flex-1 px-2">
              <div className="space-y-3 pb-4">
                {Object.entries(groupedConversations).map(([groupKey, convs]) => {
                  if (convs.length === 0) return null;
                  return (
                    <div key={groupKey}>
                      <p className="text-2xs font-medium text-faint px-3 mb-0.5">
                        {dateGroupLabels[groupKey]}
                      </p>
                      <div className="space-y-0.5">
                        {convs.map(conv => (
                          <button
                            key={conv.id}
                            onClick={() => selectConversation(conv.id)}
                            className={cn(
                              "flex flex-col w-full text-left rounded-md px-3 py-1.5 transition-colors cursor-pointer",
                              currentConversation?.id === conv.id
                                ? "text-primary-text cursor-default [&>span:first-child]:font-medium"
                                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                            )}
                          >
                            <span className="text-sm truncate">{conv.title}</span>
                            <span className="text-2xs text-muted-foreground">
                              {format(new Date(conv.updatedAt), "MMM d, h:mm a")}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {filteredConversations.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    {searchQuery ? "No matching conversations" : "No conversations yet"}
                  </p>
                )}
              </div>
            </ScrollArea>
          </>
        )}
      </div>
    </>
  );

  // The outer box keeps the nav's place in the page; while peeking only the inner one widens, over the chat.
  return (
    <div className={cn("relative h-full shrink-0 transition-[width] duration-200", pinned ? "w-60" : "w-14")}>
      <aside
        data-ann-nav
        data-peek={peek ? "" : undefined}
        {...rail}
        className={cn(
          "absolute inset-y-0 left-0 flex flex-col overflow-hidden rounded-r-2xl border-r border-sidebar-border bg-background transition-all duration-200",
          compact ? "w-14" : "w-60",
          peek && "z-30 shadow-[var(--k-shadow-e3,0_12px_32px_rgba(0,0,0,0.12))]",
        )}
      >
        {compact ? compactRail : fullNav}
      </aside>
    </div>
  );
}

/** The store (sub-account) Ann answers about: the same stores as the page bar's switcher, as a nav-width row. */
function StoreSwitcher({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const { marketplace } = useMarketplace();
  const { currentAccount, stores, currentStore, setCurrentStore } = useAccounts();
  const accountName = currentAccount?.merchantName || "No account";
  const storeName = currentStore?.name || accountName;
  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={!currentAccount}
          aria-label={`Sub-account: ${storeName}. Change sub-account`}
          className="flex h-10 w-full items-center gap-2 rounded-md border border-border/60 bg-surface px-2.5 text-left transition-colors hover:bg-sidebar-accent disabled:opacity-50"
        >
          <MarketplaceMark marketplace={marketplace} size={16} />
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-xs font-medium text-foreground">{storeName}</span>
            <span className="truncate text-2xs text-muted-foreground">{accountName}</span>
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="z-[70] w-[--radix-dropdown-menu-trigger-width] min-w-56">
        <DropdownMenuLabel className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">{accountName}</DropdownMenuLabel>
        {stores.map((st) => (
          <DropdownMenuItem key={st.id} onSelect={() => setCurrentStore(st.id)} className="gap-2 text-xs">
            <MarketplaceMark marketplace={marketplace} size={13} />
            <span className={cn("min-w-0 flex-1 truncate", currentStore?.id === st.id && "font-medium text-primary-text")}>{st.name}</span>
            <span className="text-2xs text-muted-foreground">{st.region}</span>
            {currentStore?.id === st.id && <Check className="h-3 w-3 text-primary-text" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate("/settings/accounts")} className="text-xs text-muted-foreground">
          Manage sub-accounts
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
