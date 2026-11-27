# Same Night

Find the UTC moment that puts the most people inside their local evening, give every office its own host and local run order, and budget a stipend and delivery for every remote person with business-day cut-offs.

![Screenshot](apps/same-night/docs/screenshot.png)


## This repository

```text
apps/same-night/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & rules

When a global team plans one end-of-year party, one hub gets Thursday evening while another gets a 2 am calendar invite and remote staff miss out on deliveries. Same Night enforces five deterministic rules:

1. **IANA local time with DST** via `Intl.DateTimeFormat` (including southern-hemisphere summer).
2. **Best UTC slot solver** across every 15-minute candidate within ±12 h, minimising `Σ headcount × pain` against each office's local weekday evening window, with an +8 h repeat session suggested whenever total pain > 0.
3. **Proportional stipend scaling** capped at `stipendCapBase` per remote person, with over-budget totals scaled down and cents allocated by largest remainder so the sum equals `budgetBase` exactly.
4. **Business-day delivery cut-offs** counting 3 local business days backwards, skipping weekends and listed office holidays.
5. **Host coverage** requiring a host for every office and a nominated delivery contact for `remote-only` hubs.

## What it looks like

The home centrepiece is the **Terminator Strip**: a flat world map (SVG) with the astronomically computed day/night boundary and soft twilight edge. Each office is a lit architectural window when inside its local evening and dim otherwise, ringed by headcount, with a 24-hour time slider, gold best-slot bracket, and a row of live local clocks.

- **Lenses (`1`–`5`):** Local time, Fit / pain, Stipend, Delivery, Headcount.
- **Tools:** Meridian (slot solver & 24h pain curve), Relay (host roster & local order of ceremony), Parcel run (stipends & remote deliveries), Dial-in card (printable join times & handover checklist).
- **Fallbacks:** Pure SVG (zero WebGL dependency), `?nowebgl` and reduced-motion ready, plus an accessible List view table.

## Prerequisites

- Microsoft Fabric with the Fabric Apps workload enabled on a capacity
- Workspace Edit permission
- Node.js 20+

## Run locally

```bash
npm install # at repo root
cd apps/same-night
npm run dev        # demo mode with deterministic seed and persona switcher (port 5279)
npm run dev:fabric # connected to Fabric
```

## Deploy

```bash
npx rayfin up --workspace-id <id>
```

## Seed

```bash
npm run seed:fabric -- --admin-email you@org.com
```

## How it works

| Entity | Key fields | Row-level security |
|---|---|---|
| `Gathering` | `gatheringName`, `startUtc`, `durationMin`, `windowStartMin`, `windowEndMin`, `stipendCapBase`, `budgetBase`, `organiserSub` | Read all authenticated; create/update/delete `claims.sub.eq(item.organiserSub)` |
| `Office` | `gatheringId`, `city`, `tzId`, `headcount`, `remoteCount`, `mode`, `stipend`, `fxToBase`, `holidays`, `hostSub` | Read all authenticated; create/delete organiser; update organiser `.or` host |
| `Delivery` | `officeId`, `organiserSub`, `hostSub`, `personName`, `vendor`, `status`, `orderBy`, `cost` | Read all authenticated; create/update/delete organiser `.or` host |

Domain functions in `src/domain/store.ts` enforce admin/organiser checks and validation rules in both demo and Fabric modes.

## Known limits

- Organiser role checks beyond `organiserSub` equality are enforced in `src/domain/store.ts`.
- The handover checklist state is local to the session.

## Later

- Persist handover checklist completion per office in Rayfin.
- Calendar `.ics` export for each local hub and repeat session.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 5.7 – Same Night

**Blurb:** Planning one global holiday party across Sydney, Singapore, Bengaluru, London, and Toronto usually leaves half the company joining at two in the morning. Same Night maps every office across a live astronomical day-and-night terminator, solves for the UTC slot with the lowest staff-minute pain, suggests an eight-hour repeat session when needed, and scales remote stipends to the exact cent with holiday-aware delivery cut-offs. Built with Microsoft Fabric Apps for AI at Work.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
