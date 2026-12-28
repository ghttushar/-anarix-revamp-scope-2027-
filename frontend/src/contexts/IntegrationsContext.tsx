import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type ServiceKey =
  | "profitability"
  | "advertising"
  | "rules"
  | "catalog"
  | "bi"
  | "dayparting";

export interface WhatsAppIntegration {
  id: string;
  phoneNumber: string;
  countryCode: string;
  verifiedAt: string;
  services: ServiceKey[];
  accountIds: string[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

/** One AI assistant connected over MCP ("codex" is ChatGPT). Connect again to add another account. */
export interface McpClientConnection {
  id: string;
  client: "claude" | "codex";
  /** Shown on the connection row: "Claude · account 2". */
  account: string;
  connectedAt: string;
  paused?: boolean;
}

/** When a workspace was connected and whether Ann is paused there. */
export interface WorkspaceMeta {
  connectedAt: string;
  paused?: boolean;
}

interface IntegrationsContextType {
  integrations: WhatsAppIntegration[];
  addIntegration: (i: Omit<WhatsAppIntegration, "id" | "createdAt" | "updatedAt">) => WhatsAppIntegration;
  updateIntegration: (id: string, updates: Partial<WhatsAppIntegration>) => void;
  removeIntegration: (id: string) => void;
  toggleEnabled: (id: string) => void;
  getIntegration: (id: string) => WhatsAppIntegration | undefined;
  /** MCP: an AI assistant (Claude, ChatGPT) connected to Ann. True while any client is connected. */
  mcpConnected: boolean;
  /** Off disconnects every client; on adds a Claude connection when there is none. */
  setMcpConnected: (on: boolean) => void;
  mcpClients: McpClientConnection[];
  addMcpClient: (client: McpClientConnection["client"]) => McpClientConnection;
  updateMcpClient: (id: string, updates: Partial<McpClientConnection>) => void;
  removeMcpClient: (id: string) => void;
  /** Put back a connection that was just removed (Undo). */
  restoreMcpClient: (c: McpClientConnection) => void;
  /** Workspace AI: ids of the chat workspaces Ann is connected to (slack, teams, google, discord, zoom). */
  workspaces: string[];
  setWorkspaceConnected: (id: string, on: boolean) => void;
  workspaceMeta: Record<string, WorkspaceMeta>;
  setWorkspacePaused: (id: string, paused: boolean) => void;
  /** Coming-soon integrations the user asked to hear about. */
  notifyMe: string[];
  toggleNotifyMe: (id: string) => void;
  /** Put back a WhatsApp number that was just removed (Undo). */
  restoreIntegration: (i: WhatsAppIntegration) => void;
}

const IntegrationsContext = createContext<IntegrationsContextType | null>(null);
const STORAGE_KEY = "anarix_integrations";
const MCP_KEY = "anarix_mcp_connected";
const WORKSPACES_KEY = "anarix_workspaces";
const MCP_CLIENTS_KEY = "anarix_mcp_clients";
const WORKSPACE_META_KEY = "anarix_workspace_meta";
const NOTIFY_KEY = "anarix_integration_notify";
const CLIENT_NAME = { claude: "Claude", codex: "ChatGPT" } as const;

function readStored<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function IntegrationsProvider({ children }: { children: ReactNode }) {
  const [integrations, setIntegrations] = useState<WhatsAppIntegration[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(integrations));
  }, [integrations]);

  // MCP clients. The older boolean "connected" flag becomes one Claude connection.
  const [mcpClients, setMcpClients] = useState<McpClientConnection[]>(() => {
    const stored = readStored<McpClientConnection[] | null>(MCP_CLIENTS_KEY, null);
    if (stored) return stored;
    return readStored(MCP_KEY, false)
      ? [{ id: "mcp_legacy", client: "claude", account: "Claude", connectedAt: new Date().toISOString() }]
      : [];
  });
  const mcpConnected = mcpClients.length > 0;
  useEffect(() => {
    try {
      localStorage.setItem(MCP_CLIENTS_KEY, JSON.stringify(mcpClients));
      localStorage.setItem(MCP_KEY, JSON.stringify(mcpClients.length > 0));
    } catch { /* storage unavailable */ }
  }, [mcpClients]);
  const addMcpClient = (client: McpClientConnection["client"]) => {
    const n = mcpClients.filter((c) => c.client === client).length + 1;
    const created: McpClientConnection = {
      id: `mcp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      client,
      account: n > 1 ? `${CLIENT_NAME[client]} · account ${n}` : CLIENT_NAME[client],
      connectedAt: new Date().toISOString(),
    };
    setMcpClients((prev) => [...prev, created]);
    return created;
  };
  const updateMcpClient = (id: string, updates: Partial<McpClientConnection>) =>
    setMcpClients((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
  const removeMcpClient = (id: string) => setMcpClients((prev) => prev.filter((c) => c.id !== id));
  const restoreMcpClient = (c: McpClientConnection) =>
    setMcpClients((prev) => (prev.some((p) => p.id === c.id) ? prev : [...prev, c]));
  const setMcpConnected = (on: boolean) => {
    if (!on) setMcpClients([]);
    else if (mcpClients.length === 0) addMcpClient("claude");
  };

  const [workspaces, setWorkspaces] = useState<string[]>(() => readStored(WORKSPACES_KEY, []));
  useEffect(() => {
    try { localStorage.setItem(WORKSPACES_KEY, JSON.stringify(workspaces)); } catch { /* storage unavailable */ }
  }, [workspaces]);
  const [workspaceMeta, setWorkspaceMeta] = useState<Record<string, WorkspaceMeta>>(() => readStored(WORKSPACE_META_KEY, {}));
  useEffect(() => {
    try { localStorage.setItem(WORKSPACE_META_KEY, JSON.stringify(workspaceMeta)); } catch { /* storage unavailable */ }
  }, [workspaceMeta]);
  const setWorkspaceConnected = (id: string, on: boolean) => {
    setWorkspaces((prev) => (on ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((w) => w !== id)));
    setWorkspaceMeta((prev) => {
      const next = { ...prev };
      if (on) next[id] = { connectedAt: new Date().toISOString() };
      else delete next[id];
      return next;
    });
  };
  const setWorkspacePaused = (id: string, paused: boolean) =>
    setWorkspaceMeta((prev) => ({ ...prev, [id]: { connectedAt: prev[id]?.connectedAt ?? new Date().toISOString(), paused } }));

  const [notifyMe, setNotifyMe] = useState<string[]>(() => readStored(NOTIFY_KEY, []));
  useEffect(() => {
    try { localStorage.setItem(NOTIFY_KEY, JSON.stringify(notifyMe)); } catch { /* storage unavailable */ }
  }, [notifyMe]);
  const toggleNotifyMe = (id: string) =>
    setNotifyMe((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const addIntegration: IntegrationsContextType["addIntegration"] = (i) => {
    const now = new Date().toISOString();
    const created: WhatsAppIntegration = {
      ...i,
      id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      createdAt: now,
      updatedAt: now,
    };
    setIntegrations((prev) => [...prev, created]);
    return created;
  };

  const updateIntegration: IntegrationsContextType["updateIntegration"] = (id, updates) => {
    setIntegrations((prev) =>
      prev.map((it) =>
        it.id === id ? { ...it, ...updates, updatedAt: new Date().toISOString() } : it
      )
    );
  };

  const removeIntegration = (id: string) =>
    setIntegrations((prev) => prev.filter((it) => it.id !== id));

  const toggleEnabled = (id: string) =>
    setIntegrations((prev) =>
      prev.map((it) =>
        it.id === id ? { ...it, enabled: !it.enabled, updatedAt: new Date().toISOString() } : it
      )
    );

  const getIntegration = (id: string) => integrations.find((it) => it.id === id);
  const restoreIntegration = (i: WhatsAppIntegration) =>
    setIntegrations((prev) => (prev.some((p) => p.id === i.id) ? prev : [...prev, i]));

  return (
    <IntegrationsContext.Provider
      value={{
        integrations, addIntegration, updateIntegration, removeIntegration, toggleEnabled, getIntegration,
        mcpConnected, setMcpConnected, mcpClients, addMcpClient, updateMcpClient, removeMcpClient, restoreMcpClient,
        workspaces, setWorkspaceConnected, workspaceMeta, setWorkspacePaused, notifyMe, toggleNotifyMe, restoreIntegration,
      }}
    >
      {children}
    </IntegrationsContext.Provider>
  );
}

export function useIntegrations() {
  const ctx = useContext(IntegrationsContext);
  if (!ctx) throw new Error("useIntegrations must be used within IntegrationsProvider");
  return ctx;
}

export const SERVICE_META: Record<
  ServiceKey,
  { label: string; description: string }
> = {
  profitability: { label: "Profitability", description: "Margin drops, COGS swings, P&L anomalies." },
  advertising: { label: "Advertising", description: "ACoS spikes, budget pacing, campaign issues." },
  rules: { label: "Automation", description: "Automation triggers, execution errors, applied changes." },
  catalog: { label: "Catalog", description: "Stockouts, listing suppressions, inventory risks." },
  bi: { label: "Business Intelligence", description: "Share of voice shifts, keyword anomalies." },
  dayparting: { label: "Day Parting", description: "Schedule changes, missed windows, overrides." },
};
