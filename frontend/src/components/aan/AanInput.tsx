import { useState, useRef, useEffect, KeyboardEvent } from "react";
import { useAan } from "./AanContext";
import { useAanEvents } from "./autonomous/AanEventsContext";
import { useActivePanel } from "@/contexts/ActivePanelContext";
import { SCENARIOS } from "@/data/mockAanScenarios";
import { WORKSPACE_CORPUS } from "@/data/mockWorkspaceCorpus";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Square, X, Paperclip, ChevronDown, Check, Zap, Brain, Cpu, Gauge } from "lucide-react";
import { AanMascot } from "./AanMascot";
import { useAanPresence } from "./AanPresenceContext";
import { cn } from "@/lib/utils";
import { useSpecimen } from "@/components/design-system/specimen-context";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { AanWord } from "@/components/aan/AanWord";
import { useSession } from "@/contexts/SessionContext";
import { useAccounts } from "@/contexts/AccountContext";
import { ArrowRight } from "lucide-react";
const isReportRequest = (message: string): boolean => {
  const lower = message.toLowerCase();
  return lower.includes("report") || lower.includes("generate report") || lower.includes("create report") || lower.includes("performance report") || lower.includes("last 7 days") || lower.includes("weekly report") || lower.includes("data visualization");
};

const isAuditRequest = (message: string): boolean => {
  const lower = message.toLowerCase();
  return lower.includes("audit") || lower.includes("health") || lower.includes("account health") || lower.includes("review") || lower.includes("analyze account") || lower.includes("paragraph") || lower.includes("summary");
};

const getReportSummary = () => `I've analyzed your Amazon advertising data for the last 7 days. Here's what I found:

**Performance Summary:**
• Total Ad Spend: $10,973.60
• Total Ad Sales: $36,955.24
• Overall ROAS: 3.37x

**Top Performers:**
Your best performing campaign is "SP | Bamboo | 8 inch | Queen" with a 6.01x ROAS, followed by "SB | Bed in a Box Mattress" at 6.19x ROAS. These campaigns are efficiently converting ad spend into sales.

**Opportunities:**
Consider optimizing "SP | Bamboo | Queen" (1.88x ROAS) and "SP | Bamboo | 8 inch | Twin" (2.04x ROAS) which are underperforming relative to your account average.

Generating full report with data visualizations...`;

const getAuditSummary = () => `I've completed a comprehensive audit of your Amazon account. Here's what I found:

**Overall Health Score: 78/100**

Your account shows strong fundamentals with a few areas requiring attention. The most critical issue is your advertising efficiency, where I've identified significant wasted spend on non-converting keywords.

Key findings include 15 high-spend, zero-conversion keywords that should be paused immediately, 23 products missing optimized backend search terms, and 8 products priced 5-10% higher than top competitors.

On the positive side, all products have sufficient inventory health for the next 45 days.

Running full audit analysis...`;

const mockResponses = [
  {
    content: "I've analyzed your campaign performance. Based on the data, I recommend adjusting the bid for your top-performing keywords. Here's a draft of the changes:",
    draft: {
      id: "draft-1",
      type: "bid_change" as const,
      title: "Keyword Bid Optimization",
      description: "Increase bids on high-performing keywords to capture more impressions during peak hours.",
      changes: [
        { field: "wireless earbuds", before: "$1.35", after: "$1.65" },
        { field: "bluetooth headphones", before: "$1.15", after: "$1.45" },
        { field: "smart home devices", before: "$1.25", after: "$1.50" },
      ],
      status: "pending" as const,
    },
  },
  {
    content: "I found some underperforming campaigns that could be paused to improve overall ROAS. Would you like me to prepare a draft?",
    draft: undefined,
  },
  {
    content: "Your TACoS has improved by 3.2% this week. The main contributors are your Electronics and Kitchen Appliances ad groups. Keep up the good work!",
    draft: undefined,
  },
];

const PROMPT_SUGGESTIONS = [
  "Optimize my top spending campaigns",
  "Show me wasted spend analysis",
  "Compare this week vs last week",
  "Which keywords should I pause?",
  "Find budget reallocation opportunities",
];

const AI_MODELS = [
  { id: "gemini-flash", name: "Gemini 3 Flash", description: "Fast responses, great for most tasks", icon: Zap },
  { id: "gemini-pro", name: "Gemini 2.5 Pro", description: "Complex reasoning & analysis", icon: Brain },
  { id: "gpt-5", name: "GPT-5", description: "Powerful all-rounder", icon: Cpu },
  { id: "gpt-5-mini", name: "GPT-5 Mini", description: "Balanced speed & quality", icon: Gauge },
];

interface AttachedFile {
  name: string;
  size: number;
  type: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

/** compact: the narrow side panel (nav width). hero: the full page with no question asked yet - Ann large in the
 *  middle, a greeting, the input centred under it and an "Explore by" list of starters. */
export function AanInput({ compact = false, hero = false }: { compact?: boolean; hero?: boolean } = {}) {
  const { user } = useSession();
  const { currentStore, currentAccount } = useAccounts();
  const storeName = currentStore?.name || currentAccount?.merchantName || "your store";
  const { addMessage, setGenerationState, messages, selectedModel, setSelectedModel, pendingPrompt, setPendingPrompt, pendingAutoSend, getResponder, isGenerating, generationType, setInputFocused, replyPhase, setReplyPhase } = useAan();
  const { fireScenario } = useAanEvents();
  const { setDataPanel } = useActivePanel();
  const { registerAnchor } = useAanPresence();
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const sample = !!useSpecimen();
  const [isFocused, setIsFocused] = useState(false);
  const [showSuggestion, setShowSuggestion] = useState(false);
  const [suggestionVisible, setSuggestionVisible] = useState(false);
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [modelOpen, setModelOpen] = useState(false);
  const [inputAnchorEl, setInputAnchorEl] = useState<HTMLDivElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const suggestionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Bumped by Stop (and unmount) so an in-flight prepareReply knows to drop its reply.
  const replyTokenRef = useRef(0);

  // Register the top-left input slot as the resting anchor for the travelling Ann presence
  useEffect(() => {
    registerAnchor("input", inputAnchorEl, hero ? 72 : 44);
    return () => registerAnchor("input", null);
  }, [inputAnchorEl, registerAnchor, hero]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      if (suggestionTimerRef.current) clearTimeout(suggestionTimerRef.current);
      replyTokenRef.current++;
      setReplyPhase(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (messages.length > 0 && messages[messages.length - 1].role === "assistant" && !isLoading) {
      setSuggestionIndex(Math.floor(Math.random() * PROMPT_SUGGESTIONS.length));
      suggestionTimerRef.current = setTimeout(() => {
        setShowSuggestion(true);
        requestAnimationFrame(() => setSuggestionVisible(true));
      }, 500);
    }
    return () => {
      if (suggestionTimerRef.current) clearTimeout(suggestionTimerRef.current);
    };
  }, [messages, isLoading]);

  // Consume pending prompt from openAan / Insights / Ask Ann tooltip: seed the input, or send it with autoSend.
  useEffect(() => {
    if (pendingPrompt) {
      const prompt = pendingPrompt;
      const send = pendingAutoSend;
      setPendingPrompt(null);
      if (send) void handleSend(prompt);
      else setInput(prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);
  /** Every mock reply is staged: Ann thinks (searching orb) for 2s, works (solving orb) for 2s, then answers.
   *  Resolves false when Stop interrupted it, so the caller drops the reply. */
  const prepareReply = async () => {
    const token = ++replyTokenRef.current;
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    setIsLoading(true);
    setReplyPhase("thinking");
    await wait(2000);
    if (token !== replyTokenRef.current) return false;
    setReplyPhase("working");
    await wait(2000);
    if (token !== replyTokenRef.current) return false;
    setReplyPhase(null);
    setIsLoading(false);
    return true;
  };

  const handleStop = () => {
    replyTokenRef.current++;
    setReplyPhase(null);
    setIsLoading(false);
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (progressIntervalRef.current) { clearInterval(progressIntervalRef.current); progressIntervalRef.current = null; }
    setGenerationState(false, null, 0);
    addMessage("Generation stopped.", "assistant");
  };

  const handleSend = async (override?: string) => {
    const raw = typeof override === "string" ? override : input;
    if (!raw.trim() || isLoading) return;
    const userMessage = raw.trim();
    if (typeof override !== "string") setInput("");
    setShowSuggestion(false);
    setSuggestionVisible(false);
    setAttachedFiles([]);
    addMessage(userMessage, "user");

    // Ann thinks, then works, before any reply (Stop cancels it).
    if (!(await prepareReply())) return;

    // A mounted page (alert, meeting, task, rule canvas, campaign creator…) answers in its own voice.
    const responder = getResponder();
    if (responder) {
      try {
        const out = await responder(userMessage);
        const text = typeof out === "string" ? out : out.text;
        if (text) addMessage(text, "assistant");
      } catch {
        addMessage("Something went wrong preparing that. Try again?", "assistant");
      }
      return;
    }

    // Trigger console keywords: "trigger <scenario-id>" fires an autonomous scenario
    const triggerMatch = userMessage.match(/^\s*trigger\s+([\w-]+)\s*$/i);
    if (triggerMatch) {
      const id = triggerMatch[1].toLowerCase();
      const found = SCENARIOS.find((s) => s.id === id);
      if (found) {
        fireScenario(id);
        setDataPanel("aan-inbox");
        addMessage(
          `Fired scenario **${found.title}**. Check the Ann Inbox — it will progress through detection → analysis → approval.`,
          "assistant"
        );
        return;
      }
      addMessage(
        `Unknown trigger \`${id}\`. Available: ${SCENARIOS.map((s) => `\`${s.id}\``).join(", ")}.`,
        "assistant"
      );
      return;
    }

    // Universal workspace search: "find: <query>"
    const findMatch = userMessage.match(/^\s*find:\s*(.+)$/i);
    if (findMatch) {
      const q = findMatch[1].toLowerCase();
      const hits = WORKSPACE_CORPUS.filter((w) =>
        w.title.toLowerCase().includes(q) ||
        w.snippet.toLowerCase().includes(q) ||
        w.keywords.some((k) => k.includes(q))
      ).slice(0, 6);
      if (hits.length === 0) {
        addMessage(`No results for \`${findMatch[1]}\` across Slack, Email, Meetings, Amazon, Walmart, or Docs.`, "assistant");
        return;
      }
      const body = hits
        .map((h) => `**[${h.source}] ${h.title}** — ${h.snippet}\n_${h.who} · ${h.when}_`)
        .join("\n\n");
      addMessage(`Found ${hits.length} results across your workspace:\n\n${body}`, "assistant");
      return;
    }


    if (isReportRequest(userMessage)) {
      addMessage(getReportSummary(), "assistant");
      setGenerationState(true, "report", 0);
      let progress = 0;
      progressIntervalRef.current = setInterval(() => {
        progress += 100 / 30;
        if (progress >= 100) { if (progressIntervalRef.current) clearInterval(progressIntervalRef.current); progress = 100; }
        setGenerationState(true, "report", progress);
      }, 1000);
      timerRef.current = setTimeout(() => {
        if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
        setGenerationState(false, null, 0);
        addMessage("**Report Ready!** Click below to view the full report with data visualizations.", "assistant", {
          id: "report-" + Date.now(), type: "report" as const, title: "Last 7 Days Campaign Performance",
          description: "Amazon • Performance overview with data visualizations",
          changes: [{ field: "Total Ad Spend", before: "N/A", after: "$10,973.60" }, { field: "Total Ad Sales", before: "N/A", after: "$36,955.24" }, { field: "Overall ROAS", before: "N/A", after: "3.37x" }],
          status: "pending" as const,
        });
      }, 30000);
      return;
    }

    if (isAuditRequest(userMessage)) {
      addMessage(getAuditSummary(), "assistant");
      setGenerationState(true, "audit", 0);
      let progress = 0;
      progressIntervalRef.current = setInterval(() => {
        progress += 100 / 30;
        if (progress >= 100) { if (progressIntervalRef.current) clearInterval(progressIntervalRef.current); progress = 100; }
        setGenerationState(true, "audit", progress);
      }, 1000);
      timerRef.current = setTimeout(() => {
        if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
        setGenerationState(false, null, 0);
        addMessage("**Audit Complete!** Click below to view the full health report.", "assistant", {
          id: "audit-" + Date.now(), type: "audit" as const, title: "Account Health Audit",
          description: "Health Score: 78/100 • Risk Level: Low",
          changes: [{ field: "Health Score", before: "N/A", after: "78/100" }, { field: "Wasted Spend", before: "N/A", after: "$2,341 (-15%)" }],
          status: "pending" as const,
        });
      }, 30000);
      return;
    }

    const randomResponse = mockResponses[Math.floor(Math.random() * mockResponses.length)];
    addMessage(randomResponse.content, "assistant", randomResponse.draft);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleSuggestionClick = () => {
    setInput(PROMPT_SUGGESTIONS[suggestionIndex]);
    setShowSuggestion(false);
    setSuggestionVisible(false);
  };

  const handleDismissSuggestion = () => {
    setSuggestionVisible(false);
    setTimeout(() => setShowSuggestion(false), 200);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const newFiles: AttachedFile[] = Array.from(files).map(f => ({ name: f.name, size: f.size, type: f.type }));
    setAttachedFiles(prev => [...prev, ...newFiles]);
    e.target.value = "";
  };

  const removeFile = (index: number) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  };

  // on the design system page a reply phase alone puts the input in its answering state
  const busy = isLoading || (sample && !!replyPhase);
  const currentModel = AI_MODELS.find(m => m.id === selectedModel) || AI_MODELS[0];
  const modelPicker = (
    <Popover open={modelOpen} onOpenChange={setModelOpen}>
      <PopoverTrigger asChild>
        <button className="k-inset inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors">
          <currentModel.icon className="h-3 w-3" />
          <span className="font-medium">{currentModel.name}</span>
          <ChevronDown className="h-3 w-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" side="top" className="w-64 p-1.5 z-[70]">
        <div className="space-y-0.5">
          {AI_MODELS.map((model) => {
            const Icon = model.icon;
            const isSelected = selectedModel === model.id;
            return (
              <button
                key={model.id}
                onClick={() => { setSelectedModel(model.id); setModelOpen(false); }}
                className={cn(
                  "w-full flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors",
                  isSelected ? "bg-primary/10 text-foreground" : "hover:bg-hover text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium">{model.name}</div>
                  <div className="text-2xs text-muted-foreground">{model.description}</div>
                </div>
                {isSelected && <Check className="h-3.5 w-3.5 text-primary-text shrink-0" />}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
  const starters = [
    "Show me wasted spend across non-converting keywords and ad groups.",
    `Generate a weekly ROAS and ad spend report for ${storeName}.`,
    "Analyze 14-day CPC and CTR trends across our core product categories.",
    "Find budget reallocation opportunities across my campaigns.",
  ];

  return (
    <div className={cn("shrink-0", compact ? "bg-surface" : "bg-transparent", hero && "w-full")}>
      <div className={compact ? "px-3 pb-3 pt-2" : hero ? "mx-auto w-full max-w-2xl px-6" : "pb-4 pt-3 px-[max(1rem,calc((100%-48rem)/2))]"}>
        {hero && (
          <div className="mb-6 flex flex-col items-center text-center">
            {/* Ann rests here, large, until the first question; it then travels down to the input slot */}
            <div ref={setInputAnchorEl} data-aan-anchor="input" className="mb-3 flex h-[88px] w-[88px] items-center justify-center" />
            <h1 className="font-aan text-[1.75rem] leading-tight text-foreground">Hi, {user?.firstName || "there"}</h1>
            <p className="mt-1 font-heading text-lg font-medium text-muted-foreground">How can I help you today?</p>
          </div>
        )}
        <div className="relative">
          {/* Ann presence slot - sits above the input, left-aligned. Reserves height even when no suggestion is active. */}
          <div className={cn("flex items-center gap-3 pl-3 mb-2 h-[52px]", hero && "hidden")}>
            <div
              ref={hero ? undefined : setInputAnchorEl}
              data-aan-anchor="input"
              className="w-[52px] h-[52px] flex items-center justify-center shrink-0"
            />
            {showSuggestion && (
              <div
                className={cn(
                  "flex-1 min-w-0 transition-all duration-300 ease-out",
                  suggestionVisible
                    ? "opacity-100 translate-x-0"
                    : "opacity-0 -translate-x-1"
                )}
              >
                <button
                  onClick={handleSuggestionClick}
                  className="group inline-flex max-w-full items-center gap-2 text-left"
                >
                  <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground/70 shrink-0">Suggested</span>
                  <span className="text-xs font-medium text-primary-text group-hover:underline truncate">
                    {PROMPT_SUGGESTIONS[suggestionIndex]}
                  </span>
                </button>
                <button
                  onClick={handleDismissSuggestion}
                  className="ml-2 p-0.5 rounded hover:bg-hover text-muted-foreground transition-colors"
                  aria-label="Dismiss suggestion"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>

          {/* Attached files chips */}
          {attachedFiles.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {attachedFiles.map((file, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 text-xs text-foreground">
                  <Paperclip className="h-3 w-3 text-muted-foreground" />
                  <span className="max-w-[120px] truncate">{file.name}</span>
                  <span className="text-muted-foreground">{formatFileSize(file.size)}</span>
                  <button onClick={() => removeFile(i)} className="p-0.5 rounded hover:bg-foreground/10 transition-colors">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Input container */}
          <div className={cn("k-inset relative flex items-end gap-0 border border-border bg-card focus-within:border-primary/40 focus-within:ring-1 focus-within:ring-primary/20 transition-all", hero ? "rounded-xl py-1.5 pl-1.5 shadow-[0_8px_24px_-12px_hsl(var(--primary)/0.35)]" : "rounded-lg")}>
            {/* Attachment button */}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="shrink-0 p-2.5 pb-3 text-muted-foreground hover:text-foreground transition-colors"
              title="Attach files"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.csv,.xlsx,.xls,.doc,.docx,.txt,.json"
              onChange={handleFileSelect}
              className="hidden"
            />

            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => { setIsFocused(true); setInputFocused(true); }}
              onBlur={() => { setIsFocused(false); setInputFocused(input.trim().length > 0); }}
              placeholder={compact ? "Ask Ann…" : "Ask Ann anything..."}
              className={cn("min-h-[44px] max-h-[120px] resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 pl-0", hero ? "pr-44 text-sm" : "pr-12")}
              rows={1}
              disabled={busy}
            />
            {/* centred on the single-line field (44px), pinned to the bottom when the field grows */}
            <div className={cn("absolute right-1 flex items-center gap-1.5", hero ? "bottom-2.5 right-2.5" : "bottom-1")}>
              {hero && modelPicker}
              {busy ? (
                <Button size="icon" variant="destructive" onClick={handleStop} className="h-8 w-8 rounded-lg" title="Stop generation">
                  <Square className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button size="icon" onClick={() => handleSend()} disabled={!input.trim()} className="h-8 w-8 rounded-md disabled:opacity-30">
                  <Send className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Model selector + disclaimer */}
        <div className={cn("mt-2 flex flex-wrap items-center gap-x-2 gap-y-1", hero ? "justify-center" : "justify-between")}>
          {!hero && modelPicker}
          <p className="whitespace-nowrap text-2xs text-muted-foreground font-thin mx-0">
            <AanWord /> can make mistakes.
          </p>
        </div>

        {hero && (
          <nav aria-label="Starters" className="mt-8">
            <p className="border-b border-border pb-2 text-xs font-medium text-muted-foreground">Explore by</p>
            <ul>
              {starters.map((q) => (
                <li key={q}>
                  <button
                    type="button"
                    onClick={() => void handleSend(q)}
                    className="group flex w-full items-center justify-between gap-4 rounded-md px-0 py-2 text-left text-xs text-foreground transition-colors hover:text-primary-text"
                  >
                    <span>{q}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary-text" />
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}
