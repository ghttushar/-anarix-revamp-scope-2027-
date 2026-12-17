import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { removeWithUndo } from '@/lib/undo';
import { CaretDown, CaretLeft, CaretRight } from '@phosphor-icons/react';
import { useSearchParams } from 'react-router-dom';
import styles from './signals-page.module.scss';
import { SIGNAL_TABS, type SignalTabKey } from '@legacy/constants/signals/tabs.constants';
import { SIGNAL_TAB_ICONS } from '../../signals/common/signals-icons';
import SignalsBrief from '../../signals/brief/signals-brief';
import { AlertListPanel, ALERT_FILTER_FIELDS } from '../../signals/alerts/alert-list-panel';
import { AlertDetailPanel } from '../../signals/alerts/alert-detail-panel';
import { pendingItems, type ItemBatch } from '../../signals/alerts/item-batches';
import { MeetingListPanel, MEETING_FILTER_FIELDS } from '../../signals/meetings/meeting-list-panel';
import { FilterButton } from '@/components/bars';
import { usePersistentState } from '@/hooks/usePersistentState';
import type { FilterRule } from '@/lib/tableFilters';
import { MeetingDetailPanel } from '../../signals/meetings/meeting-detail-panel';
import { MeetingMOM } from '../../signals/meetings/meeting-mom';
import { WorkStation } from '../../signals/work-station/work-station';
import { DateRangePicker, type Range } from '@/components/kit/DatePicker';
import { AccountFilterDropdown } from '../../signals/common/account-filter-dropdown';
import { CollapsedPeek, PEEK_SLIVER_WIDTH } from '../../signals/common/collapsed-peek';
import { ResizeHandle, useResizableColumn } from '../../signals/common/resizable-column';
import { PROTOTYPE_ALERTS, COMPLETED_MEETINGS, type LoggedActionItem, type MpBrand, type AlertStatus } from '@legacy/constants/signals/prototype-data';
import DiamondMascot from '../../common/diamond-mascot/diamond-mascot';
import motion from '../../signals/alerts/motion.module.scss';
import { useAan, useAanResponder } from '@/components/aan/AanContext';
import { alertReply, meetingReply, meetingTitle } from '../../signals/aan-replies';

/** Props the design-handoff preview can force on mount — never set by the real app. */
export interface SignalsPagePreview {
  accountFilterOpen?: boolean;
  calendarOpen?: boolean;
  workStation?: Omit<React.ComponentProps<typeof WorkStation>, 'onOpenAlert' | 'onOpenMeeting'>;
}

/** What the page bar should carry on the current tab: the list's search and its Filters chip (none on Brief and Work-station). */
export interface SignalsBarSlots {
  search?: { value: string; onChange: (value: string) => void; placeholder?: string };
  filter?: ReactNode;
}

const ruleOf = (field: string, value: string): FilterRule => ({ id: `${field}-${value}`, field, operator: 'is', value });

export function SignalsPage({ initialTab = 'alerts', preview, bar, renderBar }: {
  initialTab?: SignalTabKey;
  preview?: SignalsPagePreview;
  /** The host app's page level metric bar, drawn under the heading. It brings its own date range, so the header's
   *  account filter and date range are left out when it is given. */
  bar?: ReactNode;
  /** Like `bar`, but told the current tab's search + filter so the page bar can hold them (Alerts, Meetings). */
  renderBar?: (slots: SignalsBarSlots) => ReactNode;
} = {}) {
  const [activeTab, setActiveTab] = useState<SignalTabKey>(initialTab);
  // The lists' search and filters, held here so they can sit in the page level metric bar.
  const [alertSearch, setAlertSearch] = usePersistentState('signals:alerts:search', '');
  const [alertRules, setAlertRules] = usePersistentState<FilterRule[]>('signals:alerts:rules', []);
  const [meetingSearch, setMeetingSearch] = usePersistentState('signals:meetings:search', '');
  const [meetingRules, setMeetingRules] = usePersistentState<FilterRule[]>('signals:meetings:rules', []);
  const inBar = !!renderBar;
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);
  const [headerRange, setHeaderRange] = useState<Range>(() => { const to = new Date(); return { from: new Date(to.getTime() - 6 * 864e5), to }; });
  const [accountFilterOpen, setAccountFilterOpen] = useState(preview?.accountFilterOpen ?? false);
  const [filterMarketplaces, setFilterMarketplaces] = useState<MpBrand[]>([]);
  const [filterCountries, setFilterCountries] = useState<string[]>([]);
  const [filterBrands, setFilterBrands] = useState<string[]>([]);
  const [alertPhase, setAlertPhase] = useState<'view' | 'executing' | 'report' | 'genReview'>('view');
  const [execProgress, setExecProgress] = useState(0);
  const [itemsModalOpen, setItemsModalOpen] = useState(false);
  // An alert's items can be actioned in batches: some ASINs with one action, the rest with another. A batch on only some
  // of the pending items runs on the same screen (inlineRun) and leaves the alert open; the batch that covers the last
  // pending items runs the full Execute flow and resolves the alert.
  const [itemLog, setItemLog] = useState<Record<string, ItemBatch[]>>({});
  const [inlineRun, setInlineRun] = useState<{ alertId: string; batch: ItemBatch; progress: number } | null>(null);
  const inlineTimerRef = useRef<number | null>(null);
  const [loggedActions, setLoggedActions] = useState<LoggedActionItem[]>([]);
  // Today's list opens with a representative mix of states instead of every card looking identical —
  // 2nd card (a2) already read, 3rd (a3) in progress, 4th (a5) resolved, 5th (a6) explicitly needs
  // attention (the plain/default badge, not in progress).
  const [alertStatusMap, setAlertStatusMap] = useState<Record<string, AlertStatus>>({ a3: 'in_progress', a5: 'resolved', a6: 'needs_attention' });
  const [readAlertIds, setReadAlertIds] = useState<Set<string>>(new Set(['a2']));
  const [filteredAlertIds, setFilteredAlertIds] = useState<string[]>(() => PROTOTYPE_ALERTS.map((a) => a.id));
  // What the Aan side panel is talking about, when Signals opened it: answers come from that alert or meeting.
  const [aanTopic, setAanTopic] = useState<{ kind: 'alert' | 'meeting'; id: string } | null>(null);
  const { openAan } = useAan();
  const [applyCategoryFilter, setApplyCategoryFilter] = useState<{ category: string; nonce: number } | null>(null);
  const [applyMeetingFilter, setApplyMeetingFilter] = useState<{ kind: 'day' | 'status' | 'clear'; value?: string; nonce: number } | null>(null);
  // A category card (empty state, detail chips) becomes the bar's one rule.
  useEffect(() => {
    if (!applyCategoryFilter) return;
    setAlertRules([ruleOf('Category', applyCategoryFilter.category)]);
    setAlertSearch('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyCategoryFilter?.nonce]);
  useEffect(() => {
    if (!applyMeetingFilter) return;
    const f = applyMeetingFilter;
    const day = { today: 'Today', tomorrow: 'Tomorrow', earlier: 'Earlier' }[f.value as string] ?? f.value ?? '';
    setMeetingRules(f.kind === 'day' ? [ruleOf('Day', day)] : f.kind === 'status' ? [ruleOf('Status', f.value ?? '')] : []);
    setMeetingSearch('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyMeetingFilter?.nonce]);

  const selectedAlert = PROTOTYPE_ALERTS.find((a) => a.id === selectedAlertId) ?? null;
  const firstAlertId = PROTOTYPE_ALERTS.find((a) => a.day === 'today')?.id ?? PROTOTYPE_ALERTS[0]?.id;

  useAanResponder(aanTopic ? (text) => {
    if (aanTopic.kind === 'alert') {
      const a = PROTOTYPE_ALERTS.find((x) => x.id === aanTopic.id);
      return a ? alertReply(a, text) : '';
    }
    return meetingReply(aanTopic.id, text);
  } : null);

  const askAanAboutAlert = useCallback((id: string) => {
    const a = PROTOTYPE_ALERTS.find((x) => x.id === id);
    if (!a) return;
    setAanTopic({ kind: 'alert', id });
    openAan({ context: { page: 'Alert', detail: a.title } });
  }, [openAan]);

  const createPresentation = useCallback((id: string) => {
    setAanTopic({ kind: 'meeting', id });
    openAan({ context: { page: 'Meeting', detail: meetingTitle(id) }, prompt: 'Build the presentation for this meeting', autoSend: true });
  }, [openAan]);

  // Column widths: List and Aan are user-resizable (drag the handle on their shared border);
  // Detail always just fills whatever's left. Only the list/overview column collapses below a
  // minimum — dragged past that point it snaps into its own tab-specific collapsed rail instead
  // of clamping at an unreadable width.
  // minWidth is 260, not a round 220 — alert cards' badge row and detail lines genuinely need that
  // much room; narrower and content clips/overlaps instead of wrapping cleanly (confirmed live).
  const alertsListCol = useResizableColumn({ defaultWidth: 320, minWidth: 260, maxWidth: 480, collapseBelow: 160, collapsedWidth: PEEK_SLIVER_WIDTH });
  const meetingsListCol = useResizableColumn({ defaultWidth: 320, minWidth: 260, maxWidth: 480, collapseBelow: 160, collapsedWidth: PEEK_SLIVER_WIDTH });

  const logAction = useCallback((item: LoggedActionItem) => {
    setLoggedActions((prev) => [item, ...prev]);
  }, []);

  const markResolved = useCallback((id: string | null) => {
    if (!id) return;
    setAlertStatusMap((prev) => (prev[id] === 'resolved' ? prev : { ...prev, [id]: 'resolved' }));
  }, []);

  const markInProgress = useCallback((id: string | null) => {
    if (!id) return;
    setAlertStatusMap((prev) => (prev[id] === 'in_progress' ? prev : { ...prev, [id]: 'in_progress' }));
  }, []);

  const markAlertRead = useCallback((id: string | null) => {
    if (!id) return;
    setReadAlertIds((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  }, []);

  const toggleFilterMarketplace = useCallback((m: MpBrand) => {
    setFilterMarketplaces((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  }, []);
  const toggleFilterCountry = useCallback((c: string) => {
    setFilterCountries((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }, []);
  const toggleFilterBrand = useCallback((b: string) => {
    setFilterBrands((prev) => (prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]));
  }, []);
  const clearAccountFilters = useCallback(() => {
    setFilterMarketplaces([]);
    setFilterCountries([]);
    setFilterBrands([]);
    setAccountFilterOpen(false);
  }, []);

  const accountFilterCount = filterMarketplaces.length + filterCountries.length + filterBrands.length;
  const accountFilterLabel = accountFilterCount === 0 ? 'All accounts' : `${accountFilterCount} selected`;

  const goTab = useCallback((tab: SignalTabKey) => {
    setActiveTab(tab);
    setSelectedAlertId(null);
    setSelectedMeetingId(null);
    setAlertPhase('view');
    setAanTopic(null);
  }, []);

  // Links can open a tab directly (?tab=meetings), from the dashboard or from a Brief nugget. The parameter is read once
  // and cleared, so the tabs stay in charge afterwards.
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedTab = searchParams.get('tab');
  useEffect(() => {
    if (!linkedTab) return;
    if (SIGNAL_TABS.some((t) => t.key === linkedTab)) goTab(linkedTab as SignalTabKey);
    setSearchParams((p) => { p.delete('tab'); return p; }, { replace: true });
  }, [linkedTab, goTab, setSearchParams]);

  const openAlert = useCallback((id: string) => {
    setActiveTab('alerts');
    setSelectedAlertId(id);
    setAlertPhase('view');
    markAlertRead(id);
  }, [markAlertRead]);

  const openMeeting = useCallback((id: string) => {
    setSelectedMeetingId(id);
  }, []);

  const executeTimerRef = useRef<number | null>(null);

  const handleExecute = useCallback((keys: string[], label: string) => {
    const alert = PROTOTYPE_ALERTS.find((a) => a.id === selectedAlertId);
    if (!alert || !selectedAlertId) return;
    const id = selectedAlertId;
    const batch: ItemBatch = { id: `b-${Date.now()}`, label, keys };
    const pendingCount = pendingItems(alert, itemLog[id]).length;
    markInProgress(id);
    if (keys.length < pendingCount) {
      // Some items only: run here, then leave the rest open for a different action.
      if (inlineTimerRef.current !== null) window.clearInterval(inlineTimerRef.current);
      // Back to the alert (from a generated draft's review, say), where the run shows.
      setAlertPhase('view');
      setInlineRun({ alertId: id, batch, progress: 0 });
      const t = window.setInterval(() => {
        setInlineRun((run) => {
          if (!run || run.batch.id !== batch.id) { window.clearInterval(t); return run; }
          const progress = Math.min(100, run.progress + 20);
          if (progress < 100) return { ...run, progress };
          window.clearInterval(t);
          inlineTimerRef.current = null;
          setItemLog((prev) => ({ ...prev, [id]: [...(prev[id] ?? []), batch] }));
          return null;
        });
      }, 650);
      inlineTimerRef.current = t;
      return;
    }
    setItemLog((prev) => ({ ...prev, [id]: [...(prev[id] ?? []), batch] }));
    setAlertPhase('executing');
    setExecProgress(0);
    const timer = window.setInterval(() => {
      setExecProgress((prev) => {
        const next = Math.min(100, prev + 20);
        if (next >= 100) {
          window.clearInterval(timer);
          executeTimerRef.current = null;
          markResolved(id);
        }
        return next;
      });
    }, 650);
    executeTimerRef.current = timer;
  }, [selectedAlertId, itemLog, markInProgress, markResolved]);

  /** Takes back one batch on an alert (or stops the one still running). With nothing actioned left, the alert reopens. */
  const handleUndoBatch = useCallback((alertId: string, batchId: string) => {
    if (inlineRun && inlineRun.batch.id === batchId) {
      if (inlineTimerRef.current !== null) { window.clearInterval(inlineTimerRef.current); inlineTimerRef.current = null; }
      setInlineRun(null);
    }
    const left = (itemLog[alertId] ?? []).filter((b) => b.id !== batchId);
    setItemLog((prev) => ({ ...prev, [alertId]: left }));
    if (left.length === 0) {
      setAlertStatusMap((prev) => {
        if (!(alertId in prev)) return prev;
        const next = { ...prev };
        delete next[alertId];
        return next;
      });
    }
  }, [inlineRun, itemLog]);

  /** Dismiss: items still pending are logged as dismissed, so the record shows what happened to every ASIN. */
  const handleDismiss = useCallback(() => {
    const alert = PROTOTYPE_ALERTS.find((a) => a.id === selectedAlertId);
    if (!alert || !selectedAlertId) return;
    const id = selectedAlertId;
    const rest = pendingItems(alert, itemLog[id]);
    const prevLog = itemLog[id];
    const prevStatus = alertStatusMap[id];
    // Dismissing is reversible: it happens now and the toast offers Undo (§23).
    removeWithUndo({
      label: 'Alert dismissed',
      detail: alert.title,
      remove: () => {
        if ((itemLog[id] ?? []).length > 0 && rest.length > 0) {
          setItemLog((prev) => ({ ...prev, [id]: [...(prev[id] ?? []), { id: `b-${Date.now()}`, label: 'Dismissed', keys: rest.map((it) => it.sku), dismissed: true }] }));
        }
        markResolved(id);
      },
      restore: () => {
        setItemLog((prev) => { const next = { ...prev }; if (prevLog) next[id] = prevLog; else delete next[id]; return next; });
        setAlertStatusMap((prev) => { const next = { ...prev }; if (prevStatus) next[id] = prevStatus; else delete next[id]; return next; });
      },
      restoredLabel: 'Alert back in your list',
    });
  }, [selectedAlertId, itemLog, markResolved, alertStatusMap]);

  const handleUndoExecute = useCallback(() => {
    if (executeTimerRef.current !== null) {
      window.clearInterval(executeTimerRef.current);
      executeTimerRef.current = null;
    }
    setAlertPhase('view');
    setExecProgress(0);
    // The batch that was running comes back off the log; earlier batches stay.
    const left = selectedAlertId ? (itemLog[selectedAlertId] ?? []).slice(0, -1) : [];
    if (selectedAlertId) setItemLog((prev) => ({ ...prev, [selectedAlertId]: left }));
    setAlertStatusMap((prev) => {
      if (!selectedAlertId || !(selectedAlertId in prev)) return prev;
      const next = { ...prev };
      if (left.length > 0) next[selectedAlertId] = 'in_progress';
      else delete next[selectedAlertId];
      return next;
    });
  }, [selectedAlertId, itemLog]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedAlertId) setSelectedAlertId(null);
        else if (selectedMeetingId) setSelectedMeetingId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedAlertId, selectedMeetingId]);

  // "7 of 14 actioned" on list rows for alerts worked through in batches.
  const actionedCounts: Record<string, number> = Object.fromEntries(Object.entries(itemLog)
    .map(([id, batches]) => [id, batches.filter((b) => !b.dismissed).reduce((n, b) => n + b.keys.length, 0)] as const)
    .filter(([, n]) => n > 0));

  const renderAlerts = () => {
    const detailPanel = (
      <AlertDetailPanel
        alert={selectedAlert}
        isResolved={selectedAlertId ? alertStatusMap[selectedAlertId] === 'resolved' : false}
        phase={alertPhase}
        execProgress={execProgress}
        onExecuteItems={handleExecute}
        batches={selectedAlertId ? itemLog[selectedAlertId] ?? [] : []}
        inlineRun={inlineRun && inlineRun.alertId === selectedAlertId ? { batch: inlineRun.batch, progress: inlineRun.progress } : null}
        onUndoBatch={(batchId) => selectedAlertId && handleUndoBatch(selectedAlertId, batchId)}
        onViewReport={() => setAlertPhase('report')}
        onBackToAlerts={() => setAlertPhase('view')}
        onGenReview={() => setAlertPhase('genReview')}
        onOpenItems={() => setItemsModalOpen(true)}
        itemsModalOpen={itemsModalOpen}
        onCloseItems={() => setItemsModalOpen(false)}
        onLogAction={logAction}
        onDismiss={handleDismiss}
        onUndoExecute={handleUndoExecute}
        isFirstAlert={!!selectedAlertId && selectedAlertId === firstAlertId}
        onAskAan={() => selectedAlertId && askAanAboutAlert(selectedAlertId)}
        onFilterCategory={(category) => setApplyCategoryFilter({ category, nonce: Date.now() })}
        onBack={() => setSelectedAlertId(null)}
      />
    );

    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
        <div style={{ display: 'flex', gap: 16, flex: 1, minHeight: 0 }}>
          <>
              {alertsListCol.collapsed ? (
                <CollapsedPeek col={alertsListCol}>
                  <AlertListPanel
                    selectedAlertId={selectedAlertId}
                    alertStatusMap={alertStatusMap}
                    actionedCounts={actionedCounts}
                    readAlertIds={readAlertIds}
                    onSelectAlert={(id) => { setSelectedAlertId(id); setAlertPhase('view'); markAlertRead(id); }}
                    onOpenItemsForAlert={(id) => { setSelectedAlertId(id); setAlertPhase('view'); setItemsModalOpen(true); markAlertRead(id); }}
                    onFilteredChange={setFilteredAlertIds}
                    applyCategoryFilter={applyCategoryFilter}
                    width={alertsListCol.width}
                    search={inBar ? alertSearch : undefined}
                    rules={inBar ? alertRules : undefined}
                  />
                </CollapsedPeek>
              ) : (
                <AlertListPanel
                  selectedAlertId={selectedAlertId}
                  alertStatusMap={alertStatusMap}
                  actionedCounts={actionedCounts}
                  readAlertIds={readAlertIds}
                  onSelectAlert={(id) => { setSelectedAlertId(id); setAlertPhase('view'); markAlertRead(id); }}
                  onOpenItemsForAlert={(id) => { setSelectedAlertId(id); setAlertPhase('view'); setItemsModalOpen(true); markAlertRead(id); }}
                  onFilteredChange={setFilteredAlertIds}
                  applyCategoryFilter={applyCategoryFilter}
                  width={alertsListCol.width}
                  search={inBar ? alertSearch : undefined}
                  rules={inBar ? alertRules : undefined}
                />
              )}
              <div style={{ position: 'relative' as const, display: 'flex', flex: 1, minWidth: 0, height: '100%' }}>
                {detailPanel}
                <ResizeHandle dragHandleProps={alertsListCol.dragHandleProps} active={alertsListCol.dragging} side="left" />
              </div>
          </>
        </div>
      </div>
    );
  };

  const renderMeetings = () => {
    const isCompleted = selectedMeetingId ? COMPLETED_MEETINGS.some((m) => m.id === selectedMeetingId) : false;

    const detailPanel = isCompleted ? (
      <MeetingMOM meetingId={selectedMeetingId} onGoWorkstation={() => goTab('workstation')} onBack={() => setSelectedMeetingId(null)} />
    ) : (
      <MeetingDetailPanel meetingId={selectedMeetingId} onCreatePresentation={() => selectedMeetingId && createPresentation(selectedMeetingId)} onFilterCategory={(f) => setApplyMeetingFilter({ ...f, nonce: Date.now() })} onOpenMeeting={openMeeting} onBack={() => setSelectedMeetingId(null)} />
    );

    return (
      <div style={{ display: 'flex', gap: 16, height: '100%' }}>
          <>
            {meetingsListCol.collapsed ? (
              <CollapsedPeek col={meetingsListCol}>
                <MeetingListPanel selectedMeetingId={selectedMeetingId} onSelectMeeting={openMeeting} applyFilter={applyMeetingFilter} width={meetingsListCol.width} search={inBar ? meetingSearch : undefined} rules={inBar ? meetingRules : undefined} />
              </CollapsedPeek>
            ) : (
              <MeetingListPanel selectedMeetingId={selectedMeetingId} onSelectMeeting={openMeeting} applyFilter={applyMeetingFilter} width={meetingsListCol.width} search={inBar ? meetingSearch : undefined} rules={inBar ? meetingRules : undefined} />
            )}
            <div style={{ position: 'relative' as const, display: 'flex', flex: 1, minWidth: 0, height: '100%' }}>
              {detailPanel}
              <ResizeHandle dragHandleProps={meetingsListCol.dragHandleProps} active={meetingsListCol.dragging} side="left" />
            </div>
          </>
      </div>
    );
  };

  const tabContent = () => {
    switch (activeTab) {
      case 'brief': return <SignalsBrief />;
      case 'alerts': return renderAlerts();
      case 'meetings': return renderMeetings();
      case 'workstation':
        return (
          <WorkStation
            {...preview?.workStation}
            onOpenAlert={openAlert}
            onOpenMeeting={(id) => { setActiveTab('meetings'); setSelectedMeetingId(id); }}
          />
        );
    }
  };

  const headerControls = (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ position: 'relative' }}>
            <button className={styles.dateRangeBtn} onClick={() => setAccountFilterOpen(!accountFilterOpen)}>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M2 3h12l-4.5 5.5V13l-3-1.5V8.5L2 3z" stroke="hsl(var(--primary))" strokeWidth="1.4" strokeLinejoin="round" /></svg>
              {accountFilterLabel}
              <CaretDown size={9} color="hsl(var(--primary))" weight="bold" />
            </button>
            {accountFilterOpen && (
              <AccountFilterDropdown
                marketplaces={filterMarketplaces}
                countries={filterCountries}
                brands={filterBrands}
                onToggleMarketplace={toggleFilterMarketplace}
                onToggleCountry={toggleFilterCountry}
                onToggleBrand={toggleFilterBrand}
                onAll={clearAccountFilters}
              />
            )}
          </span>
          {/* The one kit range picker (bar chip). */}
          <DateRangePicker value={headerRange} onChange={setHeaderRange} />
        </div>
  );

  const slots: SignalsBarSlots =
    activeTab === 'alerts'
      ? { search: { value: alertSearch, onChange: setAlertSearch, placeholder: 'Search alerts, ASINs, campaigns' }, filter: <FilterButton variant="chip" fields={ALERT_FILTER_FIELDS} value={alertRules} onChange={setAlertRules} /> }
      : activeTab === 'meetings'
        ? { search: { value: meetingSearch, onChange: setMeetingSearch, placeholder: 'Search meetings or accounts' }, filter: <FilterButton variant="chip" fields={MEETING_FILTER_FIELDS} value={meetingRules} onChange={setMeetingRules} /> }
        : {};
  const pageBar = renderBar ? renderBar(slots) : bar;

  return (
    <div className={styles.signalsPage}>
      {/* In the app the page bar replaces this heading row (no page title, as on every page). */}
      {!pageBar && (
        <div className={styles.header}>
          <span className={styles.headerTitle}>Signals</span>
          {headerControls}
        </div>
      )}
      {pageBar && <div className={`np-app ${styles.bar}`}>{pageBar}</div>}

      <nav className={styles.tabBar}>
        <div style={{ display: 'flex', gap: 36 }}>{/* the app-wide space between tab labels (UnderlineTabs) */}
          {SIGNAL_TABS.map((t) => (
            <button
              key={t.key}
              className={`${styles.tab} ${activeTab === t.key ? styles.tabActive : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              onClick={() => goTab(t.key)}
            >
              {(() => { const Icon = SIGNAL_TAB_ICONS[t.key]; return <Icon size={15} />; })()}
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <div className={styles.content}>
        <div className={styles.tabContent}>
          {tabContent()}
        </div>
      </div>
    </div>
  );
}
