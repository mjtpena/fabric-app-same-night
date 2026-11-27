import { useCallback, useState } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Checkbox,
  DataState,
  PageHeader,
  Section,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { HANDOVER_CHECKLIST } from '../domain/config';
import { evaluateSlot } from '../domain/rules';
import { loadWorkspace } from '../domain/store';
import type { Schema } from '../model';

export function DialInPage() {
  const { store } = useApp<Schema>();
  const fetcher = useCallback(() => loadWorkspace(store), [store]);
  const state = useAsync(fetcher, [fetcher]);
  usePolling(state.reload, 5000);

  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const gathering = state.data?.gathering ?? null;
  const offices = state.data?.offices ?? [];

  const ev = gathering
    ? evaluateSlot(gathering.startUtc, gathering.durationMin, offices, gathering.windowStartMin, gathering.windowEndMin)
    : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <PageHeader
        title="Dial-in card & Handover"
        subtitle="Printable local join times and host handover checklist"
        actions={
          <Button variant="ghost" onClick={() => window.print()}>
            Print card
          </Button>
        }
      />

      <DataState state={state} isEmpty={(d) => !d.gathering}>
        {() =>
          gathering && ev ? (
          <>
            <Section title={`${gathering.gatheringName} — Local join times`}>
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Office</Th>
                      <Th>Zone</Th>
                      <Th>Local start</Th>
                      <Th>Local end</Th>
                      <Th>Status</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {ev.byOffice.map((row) => (
                      <Tr key={row.officeId}>
                        <Td className="font-medium text-fg">{row.city}</Td>
                        <Td className="font-mono text-xs text-muted">{row.tzId}</Td>
                        <Td className="font-mono font-semibold text-fg">
                          {row.localStart.weekdayShort} {row.localStart.timeLabel}
                        </Td>
                        <Td className="font-mono">
                          {row.localEnd.weekdayShort} {row.localEnd.timeLabel}
                        </Td>
                        <Td>
                          <Badge tone={row.inWindow ? 'ok' : 'warn'}>
                            {row.inWindow ? 'Evening window' : `${row.painMin}m outside`}
                          </Badge>
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>

            <Section title="Host handover checklist">
              <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                {HANDOVER_CHECKLIST.map((item) => (
                  <div key={item.id} className="px-4 py-3 hover:bg-bg/50">
                    <Checkbox
                      checked={!!checked[item.id]}
                      onChange={(v) => setChecked((prev) => ({ ...prev, [item.id]: v }))}
                      label={
                        <span className="inline-flex items-center gap-2">
                          <span className="font-medium text-fg">{item.label}</span>
                          <span className="font-mono text-xs text-accent-11">{item.timing}</span>
                        </span>
                      }
                      description={item.detail}
                    />
                  </div>
                ))}
              </div>
            </Section>
            </>
          ) : null
        }
      </DataState>
    </div>
  );
}
