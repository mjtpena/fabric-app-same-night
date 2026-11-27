import { PageHeader, Section } from '@x10/shared/ui';

import {
  DEFAULT_DURATION_MIN,
  DEFAULT_WINDOW_END_MIN,
  DEFAULT_WINDOW_START_MIN,
  LEAD_BUSINESS_DAYS,
  REPEAT_OFFSET_HOURS,
  SEARCH_HALF_WINDOW_HOURS,
  SLOT_STEP_MIN,
} from '../domain/config';
import { formatMinutesAsClock } from '../domain/rules';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      <PageHeader title="About Same Night" subtitle="Hybrid party planning across global time zones" />

      <Section title="The problem">
        <p className="text-sm leading-relaxed text-muted">
          When a global team plans one end-of-year party, one hub gets Thursday evening while another gets a 2 am
          calendar invite and remote staff miss out on deliveries. Same Night finds the UTC slot that puts the most
          people inside their local evening, gives every hub its own host and local run order, and budgets stipends and
          parcels with business-day cut-offs.
        </p>
      </Section>

      <Section title="Rules and thresholds">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
          <li>
            <strong>IANA local time with DST:</strong> all office clocks use <code className="font-mono">Intl.DateTimeFormat</code>{' '}
            including southern-hemisphere summer offsets.
          </li>
          <li>
            <strong>Slot solver:</strong> searches every {SLOT_STEP_MIN} minutes within ±{SEARCH_HALF_WINDOW_HOURS} h
            of the proposal, minimising <code className="font-mono">Σ headcount × pain</code> against the{' '}
            {formatMinutesAsClock(DEFAULT_WINDOW_START_MIN)}–{formatMinutesAsClock(DEFAULT_WINDOW_END_MIN)} local
            weekday window ({DEFAULT_DURATION_MIN} min duration). If total pain &gt; 0, suggests a repeat session offset
            by +{REPEAT_OFFSET_HOURS} h.
          </li>
          <li>
            <strong>Stipend scaling:</strong> caps per-person stipends at the base cap and scales down proportionally
            using largest-remainder cent allocation so totals equal the budget exactly.
          </li>
          <li>
            <strong>Delivery cut-off:</strong> counts {LEAD_BUSINESS_DAYS} local business days backwards from the party
            date, skipping weekends and listed office holidays.
          </li>
        </ul>
      </Section>

      <Section title="Note">
        <p className="text-xs text-muted">
          Same Night supports event planning and budgeting workflows; it does not constitute payroll, tax, or employment
          compliance advice.
        </p>
      </Section>
    </div>
  );
}
