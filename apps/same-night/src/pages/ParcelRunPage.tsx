import { useCallback, useMemo, useState } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { allocateStipends, isDeliveryPastCutoff } from '../domain/rules';
import { createDelivery, loadWorkspace, updateDeliveryStatus } from '../domain/store';
import type { DeliveryStatus, Schema } from '../model';

const STATUS_OPTIONS: DeliveryStatus[] = ['planned', 'ordered', 'dispatched', 'delivered', 'missed'];

export function ParcelRunPage() {
  const { store, me } = useApp<Schema>();
  const fetcher = useCallback(() => loadWorkspace(store), [store]);
  const state = useAsync(fetcher, [fetcher]);
  usePolling(state.reload, 5000);

  const [officeId, setOfficeId] = useState('');
  const [personName, setPersonName] = useState('');
  const [region, setRegion] = useState('');
  const [vendor, setVendor] = useState('');
  const [cost, setCost] = useState('45');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const gathering = state.data?.gathering ?? null;
  const offices = state.data?.offices ?? [];
  const deliveries = state.data?.deliveries ?? [];
  const nowIso = useMemo(() => new Date().toISOString(), []);

  const stipends = useMemo(() => {
    if (!gathering) return null;
    return allocateStipends(offices, gathering.stipendCapBase, gathering.budgetBase);
  }, [gathering, offices]);

  const officeById = useMemo(() => new Map(offices.map((o) => [o.id, o])), [offices]);
  const pastCutoffCount = useMemo(
    () => deliveries.filter((d) => isDeliveryPastCutoff(d, nowIso)).length,
    [deliveries, nowIso],
  );

  const handleAddDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gathering || !me) return;
    const targetOffice = officeById.get(officeId) ?? offices[0];
    if (!targetOffice) return;
    setBusy(true);
    setErr(null);
    try {
      await createDelivery(store, me, gathering, targetOffice, {
        personName,
        region,
        vendor,
        cost: Number(cost) || 0,
      });
      setPersonName('');
      setRegion('');
      setVendor('');
      state.reload();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to add delivery');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (deliveryId: string, nextStatus: DeliveryStatus) => {
    const del = deliveries.find((d) => d.id === deliveryId);
    if (!del || !me) return;
    setErr(null);
    try {
      await updateDeliveryStatus(store, me, del, nextStatus);
      state.reload();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to update status');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <PageHeader title="Parcel run" subtitle="Remote stipends with proportional scaling and delivery cut-offs" />
      {err && <InlineError error={err} />}

      <DataState state={state} isEmpty={(d) => !d.gathering}>
        {() =>
          gathering && stipends ? (
            <>
              <StatStrip>
                <Stat label="Budget" value={`$${stipends.budgetBase.toFixed(2)}`} hint={gathering.baseCurrency} />
                <Stat label="Raw demand" value={`$${stipends.totalRawBase.toFixed(2)}`} hint={stipends.isScaled ? `+${stipends.overBudgetPct}% over` : 'Within budget'} />
                <Stat label="Allocated" value={`$${stipends.totalAllocatedBase.toFixed(2)}`} hint="Exact cent sum" />
                <Stat label="Past cut-off" value={`${pastCutoffCount}`} hint={`of ${deliveries.length} parcels`} />
              </StatStrip>

            {stipends.isScaled && (
              <Callout tone="warn" title="Proportional budget scaling active">
                Raw stipends exceed the {gathering.baseCurrency} {stipends.budgetBase.toFixed(2)} budget by{' '}
                {stipends.overBudgetPct}%. Allocations are scaled down proportionally with cents distributed by largest
                remainder so the total equals ${stipends.totalAllocatedBase.toFixed(2)} exactly.
              </Callout>
            )}

            <Section title="Stipend allocation by office">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Office</Th>
                      <Th numeric>Remote staff</Th>
                      <Th numeric>Capped / person</Th>
                      <Th numeric>Raw total</Th>
                      <Th numeric>Allocated ({gathering.baseCurrency})</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {stipends.byOffice.map((row) => (
                      <Tr key={row.officeId}>
                        <Td className="font-medium text-fg">{row.city}</Td>
                        <Td numeric>{row.remoteCount}</Td>
                        <Td numeric>{row.perPersonCappedBase.toFixed(2)}</Td>
                        <Td numeric>{row.rawTotalBase.toFixed(2)}</Td>
                        <Td numeric className="font-semibold text-fg">{row.allocatedBase.toFixed(2)}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>

            <Section title="Add remote parcel">
              <form onSubmit={handleAddDelivery} className="grid gap-3 sm:grid-cols-5">
                <Field htmlFor="parcel-office" label="Office">
                  <Select
                    id="parcel-office"
                    aria-label="Office"
                    value={officeId || offices[0]?.id || ''}
                    onChange={(e) => setOfficeId(e.target.value)}
                  >
                    {offices.map((o) => (
                      <option key={o.id} value={o.id}>{o.city}</option>
                    ))}
                  </Select>
                </Field>
                <Field htmlFor="parcel-recipient" label="Recipient">
                  <Input
                    id="parcel-recipient"
                    aria-label="Recipient"
                    value={personName}
                    onChange={(e) => setPersonName(e.target.value)}
                    placeholder="Full name"
                    required
                  />
                </Field>
                <Field htmlFor="parcel-region" label="Region">
                  <Input
                    id="parcel-region"
                    aria-label="Region"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    placeholder="Metro / suburb"
                  />
                </Field>
                <Field htmlFor="parcel-vendor" label="Vendor">
                  <Input
                    id="parcel-vendor"
                    aria-label="Vendor"
                    value={vendor}
                    onChange={(e) => setVendor(e.target.value)}
                    placeholder="Local bakery"
                  />
                </Field>
                <div className="flex items-end gap-2">
                  <Field htmlFor="parcel-cost" label="Cost">
                    <Input
                      id="parcel-cost"
                      aria-label="Cost"
                      type="number"
                      min="0"
                      step="0.5"
                      value={cost}
                      onChange={(e) => setCost(e.target.value)}
                    />
                  </Field>
                  <Button type="submit" variant="primary" disabled={busy}>
                    Add
                  </Button>
                </div>
              </form>
            </Section>

            <Section title="Remote deliveries">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Recipient</Th>
                      <Th>Office</Th>
                      <Th>Vendor</Th>
                      <Th>Order by</Th>
                      <Th numeric>Cost</Th>
                      <Th>Status</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {deliveries.map((d) => {
                      const late = isDeliveryPastCutoff(d, nowIso);
                      const office = officeById.get(d.officeId);
                      return (
                        <Tr key={d.id}>
                          <Td className="font-medium text-fg">
                            {d.personName}
                            {late && (
                              <span className="ml-2">
                                <Badge tone="bad">Past cut-off</Badge>
                              </span>
                            )}
                          </Td>
                          <Td>{office?.city ?? '—'}</Td>
                          <Td className="text-muted">{d.vendor}</Td>
                          <Td className="font-mono text-xs">{d.orderBy.slice(0, 10)}</Td>
                          <Td numeric>{d.cost.toFixed(2)}</Td>
                          <Td>
                            <Select
                              aria-label={`Status for ${d.personName}`}
                              value={d.status}
                              onChange={(e) => handleStatusChange(d.id, e.target.value as DeliveryStatus)}
                            >
                              {STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </Select>
                          </Td>
                        </Tr>
                      );
                    })}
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
