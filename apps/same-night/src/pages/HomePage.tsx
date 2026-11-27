import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  DataState,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
  type TodayItem,
} from '@x10/shared/ui';

import {
  allocateStipends,
  auditHosts,
  evaluateSlot,
  findBestSlot,
  isDeliveryPastCutoff,
} from '../domain/rules';
import { loadWorkspace, updateGatheringSlot } from '../domain/store';
import type { Schema } from '../model';
import { TerminatorStage, type StageLens } from '../stage/TerminatorStage';

const LENSES: Array<{ value: StageLens; label: string; key: string }> = [
  { value: 'time', label: 'Local time', key: '1' },
  { value: 'fit', label: 'Fit / pain', key: '2' },
  { value: 'stipend', label: 'Stipend', key: '3' },
  { value: 'delivery', label: 'Delivery', key: '4' },
  { value: 'headcount', label: 'Headcount', key: '5' },
];

const VIEW_ROLES: Array<{ value: 'organiser' | 'host'; label: string }> = [
  { value: 'organiser', label: 'Organiser' },
  { value: 'host', label: 'Office host' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const navigate = useNavigate();

  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<StageLens>('time');
  const [viewRole, setViewRole] = useState<'organiser' | 'host'>('organiser');
  const [focusedOfficeId, setFocusedOfficeId] = useState<string | null>(null);
  const [scrubOffsetMin, setScrubOffsetMin] = useState(0);
  const [saving, setSaving] = useState(false);

  const fetcher = useCallback(() => loadWorkspace(store), [store]);
  const state = useAsync(fetcher, [fetcher]);
  usePolling(state.reload, 5000);

  const data = state.data;
  const gathering = data?.gathering ?? null;
  const offices = data?.offices ?? [];
  const deliveries = data?.deliveries ?? [];
  const nowIso = useMemo(() => new Date().toISOString(), []);

  const activeSlotUtc = useMemo(() => {
    if (!gathering) return nowIso;
    const baseMs = new Date(gathering.startUtc).getTime();
    return new Date(baseMs + scrubOffsetMin * 60_000).toISOString();
  }, [gathering, scrubOffsetMin, nowIso]);

  const evaluation = useMemo(() => {
    if (!gathering) return null;
    return evaluateSlot(activeSlotUtc, gathering.durationMin, offices, gathering.windowStartMin, gathering.windowEndMin);
  }, [gathering, activeSlotUtc, offices]);

  const bestSlot = useMemo(() => {
    if (!gathering) return null;
    return findBestSlot(gathering.startUtc, gathering.durationMin, offices, gathering.windowStartMin, gathering.windowEndMin);
  }, [gathering, offices]);

  const bestOffsetMin = useMemo(() => {
    if (!gathering || !bestSlot) return 0;
    return Math.round((new Date(bestSlot.best.startUtc).getTime() - new Date(gathering.startUtc).getTime()) / 60_000);
  }, [gathering, bestSlot]);

  const stipends = useMemo(() => {
    if (!gathering) return null;
    return allocateStipends(offices, gathering.stipendCapBase, gathering.budgetBase);
  }, [gathering, offices]);

  const hostIssues = useMemo(() => auditHosts(offices), [offices]);

  const todayItems: TodayItem[] = useMemo(() => {
    const items: TodayItem[] = [];
    if (evaluation) {
      const outside = evaluation.byOffice.filter((o) => !o.inWindow);
      if (outside.length > 0) {
        const worst = [...outside].sort((a, b) => b.weightedPain - a.weightedPain)[0];
        items.push({
          id: `outside-${worst.officeId}`,
          title: `${outside.length} hubs outside evening window`,
          meta: `${worst.city} is at ${worst.localStart.timeLabel} (${worst.painMin}m pain)`,
          severity: 'warn',
        });
      }
    }
    const pastCutoff = deliveries.filter((d) => isDeliveryPastCutoff(d, nowIso));
    if (pastCutoff.length > 0) {
      items.push({
        id: `cutoff-${pastCutoff[0].officeId}`,
        title: `${pastCutoff.length} deliveries past cut-off`,
        meta: `First: ${pastCutoff[0].personName} (${pastCutoff[0].region})`,
        severity: 'bad',
      });
    }
    if (stipends && stipends.isScaled) {
      items.push({
        id: 'budget-over',
        title: `Stipends ${stipends.overBudgetPct}% over budget`,
        meta: `Scaled proportionally to $${stipends.budgetBase.toFixed(0)} ${gathering?.baseCurrency ?? 'USD'}`,
        severity: 'warn',
      });
    }
    if (hostIssues.length > 0) {
      items.push({
        id: `host-${hostIssues[0].officeId}`,
        title: hostIssues[0].message,
        meta: 'Assign a local host or delivery contact in Relay',
        severity: 'bad',
      });
    }
    return items.slice(0, 5);
  }, [evaluation, deliveries, nowIso, stipends, gathering, hostIssues]);

  const handleTodaySelect = useCallback((item: TodayItem) => {
    const id = item.id;
    if (id.startsWith('outside-') || id.startsWith('cutoff-') || id.startsWith('host-')) {
      const officeId = id.slice(id.indexOf('-') + 1);
      setFocusedOfficeId(officeId);
      if (id.startsWith('cutoff-')) setLens('delivery');
    } else if (id === 'budget-over') {
      setLens('stipend');
    }
  }, []);

  const handleApplySlot = useCallback(async () => {
    if (!gathering || !me || saving) return;
    setSaving(true);
    try {
      await updateGatheringSlot(store, me, gathering, activeSlotUtc);
      setScrubOffsetMin(0);
      state.reload();
    } finally {
      setSaving(false);
    }
  }, [gathering, me, saving, store, activeSlotUtc, state]);

  useHotkeys({
    '1': () => setLens('time'),
    '2': () => setLens('fit'),
    '3': () => setLens('stipend'),
    '4': () => setLens('delivery'),
    '5': () => setLens('headcount'),
    v: () => setViewRole((r) => (r === 'organiser' ? 'host' : 'organiser')),
  });

  const canApplySlot = !!me && (me.isAdmin || me.sub === gathering?.organiserSub) && viewRole === 'organiser';

  return (
    <DataState
      state={state}
      isEmpty={(d) => !d.gathering}
    >
      {() =>
        gathering && evaluation && bestSlot && stipends ? (
        <StagePage
          label="Terminator strip"
          view={view}
          title={gathering.gatheringName}
          meta={`${offices.length} hubs · ${evaluation.totalStaff} staff · ${deliveries.length} remote parcels`}
          breadcrumb={[
            { label: 'Terminator', onClick: () => setFocusedOfficeId(null) },
            ...(focusedOfficeId
              ? [{ label: offices.find((o) => o.id === focusedOfficeId)?.city ?? 'Hub' }]
              : []),
          ]}
          topRight={
            <ViewToggle
              value={view}
              onChange={setView}
              stageLabel="Map"
              glass={view === 'stage'}
            />
          }
          lenses={<LensBar lenses={LENSES} value={lens} onChange={(v) => setLens(v as StageLens)} />}
          legend={
            <Legend
              title="Key"
              collapsible
              items={[
                { color: '#f59e0b', label: 'Lit window (fits local evening)' },
                { color: '#6366f1', label: 'Dim window (outside evening)' },
                { color: '#e11d48', label: 'Host missing or parcel late' },
              ]}
            />
          }
          bottomRight={
            <ViewAsSwitch
              options={VIEW_ROLES}
              value={viewRole}
              onChange={(v) => setViewRole(v as 'organiser' | 'host')}
            />
          }
          side={
            <TodayPanel
              bare
              items={todayItems}
              activeId={focusedOfficeId ? `outside-${focusedOfficeId}` : undefined}
              onSelect={handleTodaySelect}
            />
          }
          sideCount={todayItems.length}
          stage={
            <TerminatorStage
              gathering={gathering}
              offices={offices}
              deliveries={deliveries}
              slotUtc={activeSlotUtc}
              evaluation={evaluation}
              bestSlot={bestSlot}
              stipends={stipends}
              lens={lens}
              focusedOfficeId={focusedOfficeId}
              onSelectOffice={(id) => setFocusedOfficeId((prev) => (prev === id ? null : id))}
              onScrubOffsetMin={setScrubOffsetMin}
              scrubOffsetMin={scrubOffsetMin}
              bestOffsetMin={bestOffsetMin}
              canApplySlot={canApplySlot}
              onApplySlot={handleApplySlot}
              onJumpToBest={() => setScrubOffsetMin(bestOffsetMin)}
              nowIso={nowIso}
            />
          }
          list={
            <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm text-muted">
                  Slot: <span className="font-mono font-medium text-fg">{activeSlotUtc.slice(0, 16).replace('T', ' ')} UTC</span> ·{' '}
                  {evaluation.officesFitting}/{evaluation.totalOffices} hubs lit · {evaluation.totalPain} staff-min pain
                </div>
                <button
                  type="button"
                  className="text-xs font-medium text-accent-11 underline-offset-2 hover:underline"
                  onClick={() => navigate('/meridian')}
                >
                  Open Meridian solver
                </button>
              </div>
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Office</Th>
                      <Th>Local start</Th>
                      <Th>Window</Th>
                      <Th numeric>Staff</Th>
                      <Th numeric>Pain (min)</Th>
                      <Th numeric>Stipend ({gathering.baseCurrency})</Th>
                      <Th>Host</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {offices.map((office) => {
                      const ev = evaluation.byOffice.find((e) => e.officeId === office.id);
                      const stip = stipends.byOffice.find((s) => s.officeId === office.id);
                      return (
                        <Tr key={office.id}>
                          <Td className="font-medium text-fg">
                            {office.city} <span className="text-xs text-muted">({office.mode})</span>
                          </Td>
                          <Td className="font-mono">
                            {ev ? `${ev.localStart.weekdayShort} ${ev.localStart.timeLabel}` : '—'}
                          </Td>
                          <Td>
                            <Badge tone={ev?.inWindow ? 'ok' : 'warn'}>
                              {ev?.inWindow ? 'Lit' : 'Outside'}
                            </Badge>
                          </Td>
                          <Td numeric>{office.headcount}</Td>
                          <Td numeric>{ev?.painMin ?? 0}</Td>
                          <Td numeric>{stip ? stip.allocatedBase.toFixed(2) : '0.00'}</Td>
                          <Td>
                            {office.hostName ? (
                              <span>{office.hostName}</span>
                            ) : (
                              <Badge tone="bad">Unassigned</Badge>
                            )}
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableWrap>
            </div>
          }
        />
        ) : null
      }
    </DataState>
  );
}
