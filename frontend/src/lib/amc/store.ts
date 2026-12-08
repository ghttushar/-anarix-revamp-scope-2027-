import { useSyncExternalStore } from "react";
import {
  amcAdsAccounts,
  amcDspAccounts,
  amcInstances,
  seedAudiences,
  seedExecutions,
  seedRequests,
  seedSchedules,
  type AmcCreatedAudience,
  type AmcCustomRequest,
  type AmcExecution,
  type AmcInstanceRequestStatus,
  type AmcSchedule,
} from "@/data/mockAMC";

/**
 * The AMC section's shared state (the old app's amc redux slice): which Sponsored Ads / DSP account and AMC instance
 * the pages are scoped to, plus the runs, schedules, audiences and requests made in this session. Every AMC page reads
 * it, so a run started on the execution page shows up in Executed Queries, a new schedule in Schedules, and so on.
 * The scope survives a refresh (sessionStorage); the lists are the mock backend and reset on reload.
 */
interface AmcState {
  adsAccountId: string;
  dspAccountId: string;
  /** null: the account has no AMC instance yet (the "Welcome to AMC" state). */
  instanceId: string | null;
  executions: AmcExecution[];
  schedules: AmcSchedule[];
  audiences: AmcCreatedAudience[];
  requests: AmcCustomRequest[];
  /** Instance requests made per Sponsored Ads account (when it has no instance). */
  instanceRequests: Record<string, AmcInstanceRequestStatus>;
}

const SCOPE_KEY = "anx:amc:scope";

export const instancesFor = (adsAccountId: string) => amcInstances.filter((i) => i.adsAccountId === adsAccountId);

function initialScope() {
  try {
    const raw = sessionStorage.getItem(SCOPE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as { adsAccountId: string; dspAccountId: string; instanceId: string | null };
      if (amcAdsAccounts.some((a) => a.id === s.adsAccountId)) return s;
    }
  } catch {
    /* storage blocked */
  }
  const adsAccountId = amcAdsAccounts[0].id;
  return { adsAccountId, dspAccountId: amcDspAccounts[0].id, instanceId: instancesFor(adsAccountId)[0]?.instanceId ?? null };
}

let state: AmcState = {
  ...initialScope(),
  executions: seedExecutions,
  schedules: seedSchedules,
  audiences: seedAudiences,
  requests: seedRequests,
  instanceRequests: {},
};

const listeners = new Set<() => void>();
function set(patch: Partial<AmcState>) {
  state = { ...state, ...patch };
  try {
    sessionStorage.setItem(SCOPE_KEY, JSON.stringify({ adsAccountId: state.adsAccountId, dspAccountId: state.dspAccountId, instanceId: state.instanceId }));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useAmc() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

let seq = 0;
export const amcId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${(seq++).toString(36)}`;

export const amcActions = {
  setAdsAccount(adsAccountId: string) {
    // switching the Sponsored Ads account re-scopes the instances to that account's (the old setAmcFilters)
    set({ adsAccountId, instanceId: instancesFor(adsAccountId)[0]?.instanceId ?? null });
  },
  setDspAccount(dspAccountId: string) {
    set({ dspAccountId });
  },
  setInstance(instanceId: string) {
    set({ instanceId });
  },
  requestInstance(adsAccountId: string) {
    set({ instanceRequests: { ...state.instanceRequests, [adsAccountId]: "INITIATED" } });
  },
  addExecution(e: AmcExecution) {
    set({ executions: [e, ...state.executions] });
  },
  addSchedule(s: AmcSchedule) {
    set({ schedules: [s, ...state.schedules] });
  },
  updateSchedule(id: string, patch: Partial<AmcSchedule>) {
    set({ schedules: state.schedules.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  },
  setSchedules(schedules: AmcSchedule[]) {
    set({ schedules });
  },
  addAudience(a: AmcCreatedAudience) {
    set({ audiences: [a, ...state.audiences] });
  },
  addRequest(r: AmcCustomRequest) {
    set({ requests: [...state.requests, r] });
  },
};
