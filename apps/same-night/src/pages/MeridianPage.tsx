import { useCallback, useMemo, useState } from 'react';

import { SimpleLineChart } from '@x10/shared/charts';
import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  DataState,
  InlineError,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { evaluateSlot, findBestSlot } from '../domain/rules';
import { loadWorkspace, updateGatheringSlot } from '../domain/store';
import type { Schema } from '../model';

export function MeridianPage() {
  const { store, me } = useApp<Schema>();
  const fetcher = useCallback(() => loadWorkspace(store), [store]);
  const state = useAsync(fetcher, [fetcher]);
  usePolling(state.reload, 5000);

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const gathering = state.data?.gathering ?? null;
  const offices = state.data?.offices ?? [];

  const currentEval = useMemo(() => {
    if (!gathering) return null;
    return evaluateSlot(gathering.startUtc, gathering.durationMin, offices, gathering.windowStartMin, gathering.windowEndMin);
  }, [gathering, offices]);

  const solver = useMemo(() => {
    if (!gathering) return null;
    return findBestSlot(gathering.startUtc, gathering.durationMin, offices, gathering.windowStartMin, gathering.windowEndMin);
  }, [gathering, offices]);

  const chartData = useMemo(() => {
    if (!solver) return [];
    // Sample every 60 min (every 4th 15-min step) for a clean 24h pain curve
    return solver.candidates
      .filter((_, idx) => idx % 4 === 0)
      .map((c) => ({
        time: c.startUtc.slice(11, 16),
        pain: c.totalPain,
      }));
  }, [solver]);

  const handleApplyBest = async () => {
    if (!gathering || !solver || !me) return;
    setBusy(true);
    setErr(null);
    try {
      await updateGatheringSlot(store, me, gathering, solver.best.startUtc);
      state.reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to apply slot');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <PageHeader
        title="Meridian"
        subtitle="UTC slot solver minimising staff-minutes outside local evening windows"
        actions={
          solver && gathering && solver.best.startUtc !== gathering.startUtc ? (
            <Button variant="primary" onClick={handleApplyBest} disabled={busy}>
              Apply best slot ({solver.best.startUtc.slice(11, 16)} UTC)
            </Button>
          ) : undefined
        }
      />
      {err && <InlineError error={err} />}

      <DataState state={state} isEmpty={(d) => !d.gathering}>
        {() =>
          gathering && currentEval && solver ? (
            <>
              <StatStrip>
                <Stat label="Current slot" value={`${gathering.startUtc.slice(11, 16)} UTC`} />
                <Stat label="Current pain" value={`${currentEval.totalPain}`} hint="staff-minutes" />
                <Stat label="Solver best" value={`${solver.best.startUtc.slice(11, 16)} UTC`} />
                <Stat label="Best pain" value={`${solver.best.totalPain}`} hint="staff-minutes" />
              </StatStrip>

            {!solver.everyoneFits && solver.repeatSessionUtc && (
              <Callout tone="info" title="Second repeat session suggested (+8 h)">
                No single UTC slot puts all {offices.length} hubs inside their local evening window. Run a second repeat
                session at <span className="font-mono font-semibold">{solver.repeatSessionUtc.slice(11, 16)} UTC</span> so
                the remaining hubs celebrate in their own evening.
              </Callout>
            )}

            <Section title="24-hour pain curve (staff-minutes)">
              <SimpleLineChart
                title="24-hour pain curve"
                summary="Total staff-minutes outside local evening windows across UTC slots"
                data={chartData}
                xKey="time"
                series={[{ key: 'pain', label: 'Staff-min pain' }]}
                height={220}
                bare
              />
            </Section>

            <Section title="Office breakdown at solver best slot">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Office</Th>
                      <Th>Zone</Th>
                      <Th>Local time</Th>
                      <Th numeric>Staff</Th>
                      <Th numeric>Pain (min)</Th>
                      <Th numeric>Weighted pain</Th>
                      <Th>Fit</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {solver.best.byOffice.map((ev) => (
                      <Tr key={ev.officeId}>
                        <Td className="font-medium text-fg">{ev.city}</Td>
                        <Td className="font-mono text-xs text-muted">{ev.tzId}</Td>
                        <Td className="font-mono">
                          {ev.localStart.weekdayShort} {ev.localStart.timeLabel}–{ev.localEnd.timeLabel}
                        </Td>
                        <Td numeric>{ev.headcount}</Td>
                        <Td numeric>{ev.painMin}</Td>
                        <Td numeric>{ev.weightedPain}</Td>
                        <Td>
                          <Badge tone={ev.inWindow ? 'ok' : 'warn'}>{ev.inWindow ? 'Fits' : 'Outside'}</Badge>
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>
            </>
          ) : null
        }
      </DataState>
    </div>
  );
}
