import { useMemo } from 'react';

import { useThemePref } from '@x10/shared/runtime';
import { Button } from '@x10/shared/ui';

import { CITY_COORDS } from '../domain/config';
import {
  formatMinutesAsClock,
  isDeliveryPastCutoff,
  solarPosition,
  terminatorNightPath,
  type BestSlotResult,
  type SlotEvaluation,
  type StipendSummary,
} from '../domain/rules';
import type { Delivery, Gathering, Office } from '../model';
import { continentPaths, projectLonLat } from './worldPolygons';

export type StageLens = 'time' | 'fit' | 'stipend' | 'delivery' | 'headcount';

interface Props {
  gathering: Gathering;
  offices: Office[];
  deliveries: Delivery[];
  slotUtc: string;
  evaluation: SlotEvaluation;
  bestSlot: BestSlotResult;
  stipends: StipendSummary;
  lens: StageLens;
  focusedOfficeId: string | null;
  onSelectOffice: (officeId: string) => void;
  onScrubOffsetMin: (offsetMin: number) => void;
  scrubOffsetMin: number;
  bestOffsetMin: number;
  canApplySlot: boolean;
  onApplySlot: () => void;
  onJumpToBest: () => void;
  nowIso: string;
}

const W = 1000;
const H = 460;

export function TerminatorStage({
  gathering,
  offices,
  deliveries,
  slotUtc,
  evaluation,
  bestSlot,
  stipends,
  lens,
  focusedOfficeId,
  onSelectOffice,
  onScrubOffsetMin,
  scrubOffsetMin,
  bestOffsetMin,
  canApplySlot,
  onApplySlot,
  onJumpToBest,
  nowIso,
}: Props) {
  const [themePref] = useThemePref();
  const isDark =
    themePref === 'dark' ||
    (themePref === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const landPaths = useMemo(() => continentPaths(W, H), []);
  const nightPath = useMemo(() => terminatorNightPath(slotUtc, W, H), [slotUtc]);
  const solar = useMemo(() => solarPosition(slotUtc), [slotUtc]);
  const [sunX, sunY] = projectLonLat(solar.subSolarLonDeg, solar.declDeg, W, H);

  const evalByOffice = useMemo(() => new Map(evaluation.byOffice.map((e) => [e.officeId, e])), [evaluation]);
  const stipendByOffice = useMemo(() => new Map(stipends.byOffice.map((s) => [s.officeId, s])), [stipends]);

  const deliveryStatsByOffice = useMemo(() => {
    const map = new Map<string, { total: number; pastCutoff: number; delivered: number }>();
    for (const o of offices) {
      map.set(o.id, { total: 0, pastCutoff: 0, delivered: 0 });
    }
    for (const d of deliveries) {
      const entry = map.get(d.officeId);
      if (!entry) continue;
      entry.total += 1;
      if (isDeliveryPastCutoff(d, nowIso)) entry.pastCutoff += 1;
      if (d.status === 'delivered') entry.delivered += 1;
    }
    return map;
  }, [offices, deliveries, nowIso]);

  const maxHeadcount = Math.max(1, ...offices.map((o) => o.headcount));

  // Palette tuned for both daylight (light) and twilight (dark) themes
  const oceanFill = isDark ? '#0e1326' : '#eef1f8';
  const landFill = isDark ? '#1d2542' : '#d6dced';
  const landStroke = isDark ? '#323e68' : '#b7c2df';
  const gridStroke = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(67,56,202,0.10)';
  const nightFill = isDark ? 'rgba(7, 10, 24, 0.72)' : 'rgba(30, 27, 75, 0.42)';
  const warmLit = '#f59e0b';
  const warmGlow = isDark ? '#fde68a' : '#fef3c7';
  const coolDim = isDark ? '#6366f1' : '#4f46e5';

  // Slider range: -720 .. +720 minutes (±12h from saved gathering slot)
  const bestPct = ((bestOffsetMin + 720) / 1440) * 100;
  const slotDate = new Date(slotUtc);
  const utcClock = `${String(slotDate.getUTCHours()).padStart(2, '0')}:${String(slotDate.getUTCMinutes()).padStart(2, '0')} UTC`;
  const isModified = scrubOffsetMin !== 0;

  return (
    <div className="flex h-full w-[calc(100%-var(--side-w,0px))] flex-col justify-between px-3 pb-24 pt-16 sm:px-6 sm:pb-20 sm:pt-20">
      {/* Main World Terminator SVG */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`World terminator map at ${utcClock} showing ${evaluation.officesFitting} of ${evaluation.totalOffices} offices in their evening window`}
          className="max-h-full w-full max-w-[1040px] rounded-2xl border border-border/70 shadow-sm"
          style={{ background: oceanFill }}
        >
          <defs>
            <filter id="twilight-blur" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
            <radialGradient id="warm-window-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={warmGlow} stopOpacity="0.95" />
              <stop offset="45%" stopColor={warmLit} stopOpacity="0.45" />
              <stop offset="100%" stopColor={warmLit} stopOpacity="0" />
            </radialGradient>
            <clipPath id="map-clip">
              <rect x="0" y="0" width={W} height={H} rx="14" />
            </clipPath>
          </defs>

          <g clipPath="url(#map-clip)">
            {/* Ocean background */}
            <rect x="0" y="0" width={W} height={H} fill={oceanFill} />

            {/* Graticule lines every 30 deg lon / 30 deg lat */}
            {[-120, -60, 0, 60, 120].map((lon) => {
              const [x] = projectLonLat(lon, 0, W, H);
              return (
                <line
                  key={`lon-${lon}`}
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={H}
                  stroke={gridStroke}
                  strokeWidth={lon === 0 ? 1.2 : 0.8}
                  strokeDasharray={lon === 0 ? undefined : '3 5'}
                />
              );
            })}
            {[-60, -30, 0, 30, 60].map((lat) => {
              const [, y] = projectLonLat(0, lat, W, H);
              return (
                <line
                  key={`lat-${lat}`}
                  x1={0}
                  y1={y}
                  x2={W}
                  y2={y}
                  stroke={gridStroke}
                  strokeWidth={lat === 0 ? 1.2 : 0.8}
                  strokeDasharray={lat === 0 ? undefined : '3 5'}
                />
              );
            })}

            {/* Continents */}
            {landPaths.map((d, i) => (
              <path key={i} d={d} fill={landFill} stroke={landStroke} strokeWidth="0.9" />
            ))}

            {/* Astronomical night side with soft twilight edge */}
            <path
              data-testid="terminator-night"
              d={nightPath}
              fill={nightFill}
              filter="url(#twilight-blur)"
            />

            {/* Sub-solar point marker */}
            <g transform={`translate(${sunX.toFixed(1)}, ${sunY.toFixed(1)})`} opacity={0.65}>
              <circle r="5" fill={warmLit} />
              <circle r="11" fill="none" stroke={warmLit} strokeWidth="1" strokeDasharray="2 3" />
            </g>

            {/* Office windows */}
            {offices.map((office) => {
              const coord = CITY_COORDS[office.city] ?? { lat: 0, lon: 0 };
              const [cx, cy] = projectLonLat(coord.lon, coord.lat, W, H);
              const ev = evalByOffice.get(office.id);
              const stip = stipendByOffice.get(office.id);
              const delStat = deliveryStatsByOffice.get(office.id);
              const isLit = ev?.inWindow ?? false;
              const isFocused = focusedOfficeId === office.id;
              const ringR = 13 + (office.headcount / maxHeadcount) * 10;

              let lensValue = ev ? ev.localStart.timeLabel : '--:--';
              if (lens === 'fit') {
                lensValue = ev ? (ev.painMin === 0 ? 'Fits' : `${ev.painMin}m out`) : '';
              } else if (lens === 'stipend') {
                lensValue = stip ? `$${stip.allocatedBase.toFixed(0)}` : '$0';
              } else if (lens === 'delivery') {
                lensValue = delStat
                  ? delStat.pastCutoff > 0
                    ? `${delStat.pastCutoff} late`
                    : `${delStat.delivered}/${delStat.total}`
                  : '0';
              } else if (lens === 'headcount') {
                lensValue = `${office.headcount} (${office.remoteCount} rem)`;
              }

              const hasWarning =
                (lens === 'delivery' && (delStat?.pastCutoff ?? 0) > 0) ||
                (lens === 'fit' && (ev?.painMin ?? 0) > 0) ||
                !office.hostSub;

              return (
                <g
                  key={office.id}
                  data-testid={`office-pin-${office.city.toLowerCase()}`}
                  data-lit={isLit ? 'true' : 'false'}
                  transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`}
                  className="cursor-pointer"
                  onClick={() => onSelectOffice(office.id)}
                  role="button"
                  tabIndex={0}
                  aria-label={`${office.city}: ${ev?.localStart.timeLabel ?? ''}, ${isLit ? 'in evening window' : 'outside window'}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectOffice(office.id);
                    }
                  }}
                >
                  {/* Warm candlelit halo when inside evening window */}
                  {isLit && <circle r={ringR + 12} fill="url(#warm-window-glow)" />}

                  {/* Focus ring */}
                  {isFocused && (
                    <circle
                      r={ringR + 5}
                      fill="none"
                      stroke={warmLit}
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />
                  )}

                  {/* Headcount ring */}
                  <circle
                    r={ringR}
                    fill={isDark ? 'rgba(15, 23, 42, 0.82)' : 'rgba(255, 255, 255, 0.88)'}
                    stroke={isLit ? warmLit : coolDim}
                    strokeWidth={isLit ? 2.2 : 1.5}
                  />

                  {/* Architectural 4-pane window glyph */}
                  <rect
                    x="-5.5"
                    y="-5.5"
                    width="11"
                    height="11"
                    rx="1.5"
                    fill={isLit ? warmLit : isDark ? '#334155' : '#94a3b8'}
                  />
                  <line x1="0" y1="-5.5" x2="0" y2="5.5" stroke={isDark ? '#0f172a' : '#ffffff'} strokeWidth="1" />
                  <line x1="-5.5" y1="0" x2="5.5" y2="0" stroke={isDark ? '#0f172a' : '#ffffff'} strokeWidth="1" />

                  {/* Missing host / warning dot */}
                  {hasWarning && <circle cx={ringR * 0.72} cy={-ringR * 0.72} r="3.5" fill="#e11d48" />}

                  {/* Label pill */}
                  <g transform={`translate(0, ${ringR + 14})`}>
                    <rect
                      x="-44"
                      y="-10"
                      width="88"
                      height="26"
                      rx="6"
                      fill={isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)'}
                      stroke={isFocused ? warmLit : isDark ? 'rgba(148,163,184,0.25)' : 'rgba(99,102,241,0.22)'}
                      strokeWidth="1"
                    />
                    <text
                      y="0"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill={isDark ? '#f8fafc' : '#0f172a'}
                    >
                      {office.city}
                    </text>
                    <text
                      y="11"
                      textAnchor="middle"
                      fontSize="9"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                      fill={isLit ? (isDark ? '#fbbf24' : '#b45309') : isDark ? '#94a3b8' : '#475569'}
                    >
                      {lensValue}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Bottom dock: 24h Time Slider with Gold Best-Slot Bracket + Row of Local Clocks */}
      <div className="mx-auto mt-2 w-full max-w-[1040px] space-y-2 rounded-xl border border-border/80 bg-surface/90 px-3 py-2.5 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono font-semibold text-fg" data-testid="active-utc-clock">
              {utcClock}
            </span>
            <span className="text-muted">
              Window {formatMinutesAsClock(gathering.windowStartMin)}–{formatMinutesAsClock(gathering.windowEndMin)} local
            </span>
            <span className="font-mono text-accent-11">
              {evaluation.officesFitting}/{evaluation.totalOffices} hubs lit · {evaluation.totalPain} staff-min pain
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={onJumpToBest}>
              Best slot ({new Date(bestSlot.best.startUtc).toISOString().slice(11, 16)} UTC)
            </Button>
            {canApplySlot && isModified && (
              <Button size="sm" variant="primary" onClick={onApplySlot}>
                Save slot
              </Button>
            )}
          </div>
        </div>

        {/* Slider with gold bracket for best slot */}
        <div className="relative flex items-center py-1">
          <div
            title={`Best slot: ${new Date(bestSlot.best.startUtc).toISOString().slice(11, 16)} UTC`}
            className="pointer-events-none absolute top-0 h-full w-2 -translate-x-1/2 rounded-sm border-2 border-amber-500 bg-amber-400/30"
            style={{ left: `${Math.max(1, Math.min(99, bestPct))}%` }}
          />
          <input
            type="range"
            min={-720}
            max={720}
            step={15}
            value={scrubOffsetMin}
            onChange={(e) => onScrubOffsetMin(Number(e.target.value))}
            aria-label="Scrub UTC party time"
            data-testid="slot-slider"
            className="h-2 w-full cursor-pointer accent-indigo-600"
          />
        </div>

        {/* Row of local clocks */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {evaluation.byOffice.map((ev) => {
            const isFocused = focusedOfficeId === ev.officeId;
            return (
              <button
                key={ev.officeId}
                type="button"
                onClick={() => onSelectOffice(ev.officeId)}
                className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                  isFocused
                    ? 'border-accent-9 bg-accent-3/60'
                    : 'border-border/60 bg-bg/60 hover:border-border'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-fg">{ev.city}</div>
                  <div className="font-mono text-[11px] text-muted">{ev.localStart.weekdayShort}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-xs font-semibold text-fg">{ev.localStart.timeLabel}</div>
                  <div className="flex items-center justify-end gap-1 text-[10px]">
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{ background: ev.inWindow ? warmLit : coolDim }}
                    />
                    <span className="text-muted">{ev.inWindow ? 'Lit' : `${ev.painMin}m`}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
