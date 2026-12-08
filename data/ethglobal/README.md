# ETHGlobal sniper dataset

One folder per event: `data/ethglobal/<eventId>/`, where `eventId` is ETHGlobal's slug (e.g. `cannes2026`).
Plan and rules: [`docs/sniper-plan.md`](../../docs/sniper-plan.md).

```text
data/ethglobal/cannes2026/
  event.json         one object
  tracks.json        array, one entry per partner prize track
  submissions.jsonl  one JSON object per line, one line per project
  awards.json        array, one entry per prize or finalist slot won
```

Validate (no database needed):

```bash
node scripts/sniper/load-dataset.mjs data/ethglobal/cannes2026
```

Load into Postgres (`sniper_*` tables; uses `SNIPER_DATABASE_URL`, else `DATABASE_URL`):

```bash
node scripts/sniper/load-dataset.mjs data/ethglobal/cannes2026 --write
```

Loading replaces that event's rows in one transaction, so a failed load leaves the previous rows intact.
A worked example lives in `scripts/tests/fixtures/sniper/testcon2026/`.

## Every record carries its source

```json
{ "url": "https://...", "capturedAt": "2026-12-09T10:00:00Z", "phase": "pre-event" }
```

`phase` is `pre-event` only for text captured before the event started (for example a Wayback Machine
snapshot dated before the start). Anything viewed after the event is `post-event`, because pages get
edited (prize pages gain finalist packs and winners). Generation evals may only use `pre-event` track text.

## event.json

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | ETHGlobal slug |
| `name` | string | |
| `platform` | string | `ETHGlobal` |
| `format` | `irl` \| `online` | |
| `startDate`, `endDate` | `YYYY-MM-DD` | |
| `url` | string | event page |
| `split` | `test` \| `dev` | `test` only if the event starts after the generator model's knowledge cutoff (GPT-5.5: 2025-12-01) |
| `partnerPrizeLimit` | integer \| null | max partner prizes one project may enter |
| `submissionCount` | integer \| null | organizer's reported count, used to check coverage |
| `capturedAt` | ISO timestamp | |

## tracks.json

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | `<eventId>:<sponsor-slug>:<track-slug>` |
| `sponsor`, `title` | string | |
| `totalUsd` | number \| null | |
| `places` | array | `{ "label": "1st", "amountUsd": 5000, "count": 1 }`; a split pool is one entry with `count` > 1 |
| `winnerSlots` | integer \| null | |
| `requirementText`, `judgingText` | string | the sponsor's own words |
| `source` | source | prefer the `pre-event` capture |

## submissions.jsonl

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | `<eventId>:<showcase-slug>` |
| `eventId` | string | |
| `name`, `url` | string | |
| `tagline`, `description`, `howItsMade` | string | as written by the team |
| `sponsorsUsed` | string[] | partner technologies listed on the project page (empty array if none) |
| `source` | source | |

## awards.json

| Field | Type | Notes |
| --- | --- | --- |
| `submissionId` | string | must exist in submissions |
| `kind` | `partner_prize` \| `finalist` \| `main_prize` | |
| `trackId` | string \| null | required for `partner_prize` unless only the sponsor is known (then a warning) |
| `sponsor` | string \| null | |
| `label` | string | e.g. `1st place`, `Pool prize`, `Finalist` |
| `amountUsd` | number \| null | |
| `source` | source | |
