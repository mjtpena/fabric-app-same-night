import { useCallback, useState } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { CEREMONY_SEGMENTS } from '../domain/config';
import { getLocalParts } from '../domain/rules';
import { assignOfficeHost, loadWorkspace } from '../domain/store';
import type { Office, Schema } from '../model';

export function RelayPage() {
  const { store, me } = useApp<Schema>();
  const fetcher = useCallback(() => loadWorkspace(store), [store]);
  const state = useAsync(fetcher, [fetcher]);
  usePolling(state.reload, 5000);

  const [selectedOfficeId, setSelectedOfficeId] = useState<string | null>(null);
  const [hostName, setHostName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const gathering = state.data?.gathering ?? null;
  const offices = state.data?.offices ?? [];
  const activeOffice: Office | null =
    offices.find((o) => o.id === selectedOfficeId) ?? offices[0] ?? null;

  const handleAssignHost = async (office: Office) => {
    if (!me || !hostName.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      await assignOfficeHost(store, me, office, me.sub, hostName.trim());
      setHostName('');
      state.reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to assign host');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <PageHeader title="Relay" subtitle="Host roster and local order of ceremony per hub" />
      {err && <InlineError error={err} />}

      <DataState state={state} isEmpty={(d) => !d.gathering}>
        {() =>
          gathering ? (
          <>
            <Section title="Office hosts">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Office</Th>
                      <Th>Mode</Th>
                      <Th>Host / contact</Th>
                      <Th>Action</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {offices.map((o) => (
                      <Tr key={o.id}>
                        <Td className="font-medium text-fg">{o.city}</Td>
                        <Td>{o.mode}</Td>
                        <Td>
                          {o.hostName ? (
                            <span>{o.hostName}</span>
                          ) : (
                            <Badge tone="bad">
                              {o.mode === 'remote-only' ? 'Needs delivery contact' : 'Needs host'}
                            </Badge>
                          )}
                        </Td>
                        <Td>
                          <Button
                            size="sm"
                            variant={activeOffice?.id === o.id ? 'primary' : 'ghost'}
                            onClick={() => setSelectedOfficeId(o.id)}
                          >
                            Run order
                          </Button>
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>

            {activeOffice && (
              <Section title={`Order of ceremony — ${activeOffice.city} (${activeOffice.tzId})`}>
                {!activeOffice.hostName && (
                  <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-3">
                    <Field htmlFor="host-name-input" label={`Nominate ${activeOffice.mode === 'remote-only' ? 'delivery contact' : 'host'} for ${activeOffice.city}`}>
                      <Input
                        id="host-name-input"
                        value={hostName}
                        onChange={(e) => setHostName(e.target.value)}
                        placeholder="e.g. Morgan Patel"
                      />
                    </Field>
                    <Button
                      variant="primary"
                      disabled={busy || !hostName.trim()}
                      onClick={() => handleAssignHost(activeOffice)}
                    >
                      Assign
                    </Button>
                  </div>
                )}

                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Local time</Th>
                        <Th>Segment</Th>
                        <Th>Cue</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {CEREMONY_SEGMENTS.map((seg) => {
                        const segMs = new Date(gathering.startUtc).getTime() + seg.offsetMin * 60_000;
                        const local = getLocalParts(segMs, activeOffice.tzId);
                        return (
                          <Tr key={seg.title}>
                            <Td className="font-mono font-medium text-fg">
                              {local.weekdayShort} {local.timeLabel}
                            </Td>
                            <Td className="font-medium text-fg">{seg.title}</Td>
                            <Td className="text-muted">{seg.note}</Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            )}
            </>
          ) : null
        }
      </DataState>
    </div>
  );
}
