# JudgeSwarm Sniper: current status and what's required

_Written Dec 9, 2026. Full plan and rules: [`docs/sniper-plan.md`](docs/sniper-plan.md)._

**Goal:** give the sniper one ETH hackathon link; it returns the 5 ideas with the highest odds of winning (default ranking: chance of winning at least one prize; money and finalist rankings also shown). Odds assume the idea is built as well as past winners built theirs.

**Where things stand:** Phase 0 (clean-up) is done. Phase 1 (Cannes 2026 pilot data) has its data format, database tables and loader built and tested, but **collecting the data is blocked on browser access to ethglobal.com**. Nothing after Phase 1 can start without that data.

---

## 1. Required from you now (in this order)

### 1.1 Set up the other machine

```bash
git clone https://github.com/Shikhar-395/HAC_THE_HACKATHON
cd HAC_THE_HACKATHON
git checkout sniper-phase0-phase1
pnpm install
```

Copy your `.env.local` across by hand (it is git-ignored and was **not** pushed). `.env.example` lists every variable.

Check everything works:

```bash
pnpm build && pnpm typecheck && pnpm lint
pnpm test:eval      # fixture integrity
pnpm test:sniper    # dataset validator + metrics
pnpm eval:baseline  # no-model baseline on the 2025 dev fixtures (no API calls)
pnpm dev            # then, in another terminal: pnpm test
```

`pnpm typecheck` needs `next build` or `next dev` to have run once first (it generates the `LayoutProps` type).

### 1.2 Give Claude browser access to ethglobal.com (the current blocker)

ETHGlobal sits behind a Cloudflare bot check. Claude is not allowed to solve it, and its web fetch tool can't load the event-filtered project list. Pick one:

- **Option A, Claude in Chrome (best for collecting hundreds of pages).** In Chrome: go to claude.ai/chrome → Add to Chrome → pin it → sign in with the **same Claude account and organization** as the chat → quit Chrome fully (Cmd+Q) and reopen. Allow ethglobal.com when the extension asks.
- **Option B, Claude's built-in browser.** In the Claude desktop app, press Cmd+Shift+B, open `https://ethglobal.com/events/cannes2026/prizes`, and click through the "Just a moment..." check once. The clearance usually persists.

Then tell Claude: "browser access works, start collecting Cannes 2026".

### 1.3 Send the data request to ETHGlobal

Ask before collecting at scale. ETHGlobal's terms on automated access could not be found. Draft:

> **Subject:** Research request: showcase and prize data for 2025–2026 hackathons
>
> Hi ETHGlobal team,
>
> I'm a builder who's hacked at ETHGlobal events, and I'm working on a small research project: studying which kinds of projects win partner prizes, so builders can aim their effort better.
>
> To do that properly I need data for every submission, not just the winners. For each 2025–2026 hackathon, that means:
>
> - each project's name, description, "how it's made" text and partner technologies used
> - which partner prizes each project won, plus finalist status
> - each event's prize list (tracks, amounts, how prizes are split)
>
> Is there an export or API I could use? If not, would you be okay with me collecting it slowly from the public showcase pages? I'd keep the request rate low, use it only for this research, and not republish the raw data.
>
> Happy to share what I find with you.
>
> Thanks,
> [Your name]

If they provide an export, use it instead of collecting by browser.

### 1.4 If the app is deployed on Vercel

Set `APP_PASSWORD` and `CRON_SECRET` in the Vercel project. Without them the deployed app returns 503 and the refresh/cron routes are disabled (deliberately, so nobody can spend your API credits or make the server fetch internal URLs). Local `pnpm dev` without them works as before.

### 1.5 Merge when happy

Everything is on branch `sniper-phase0-phase1`. Review and merge into `main`.

---

## 2. What was done

### Phase 0: clean-up

- **URL safety:** custom source URLs that resolve to localhost, private networks or cloud metadata are refused, including through redirects (`src/lib/url-safety.ts`). Residual risk: DNS rebinding between check and connect.
- **Access control:** `src/proxy.ts` adds Basic auth when `APP_PASSWORD` is set; on Vercel without it, 503. Refresh/cron routes require `Bearer CRON_SECRET` and fail closed on deployments (`src/lib/request-auth.ts`).
- **Crash fix:** a failed local `.judgeswarm/` save becomes a warning instead of a 500; Vercel uses the temp dir.
- **Bug fixes:** severity ranked high > medium > low (was alphabetical); `strategyProfile` validated; multi-chain input infers `mixed`; `/api/hackathons` no longer frozen as a static page.
- **Eval honesty:**
  - The live prompt no longer reuses 2025 winner phrases (`src/lib/prediction-lessons.ts`).
  - The three 2025 fixtures are marked `split: "dev"`, and every eval prints a warning plus the no-model baseline.
  - The baseline beats every recorded strategy (strict scorer: 25 vs 24; legacy scorer: 29 vs 17), so the old "11/15" result is not evidence. Details are at the top of `docs/blockchains/ethereum/evaluation.md`.
- `.env.example` added, README updated.

### Phase 1: pilot data infrastructure

- **Format:** one folder per event, `data/ethglobal/<eventId>/` with `event.json`, `tracks.json`, `submissions.jsonl`, `awards.json`. Every record keeps its source URL, capture time and `pre-event`/`post-event` flag. Spec: `data/ethglobal/README.md`.
- **Validator and loader:** `pnpm sniper:load data/ethglobal/<eventId>` validates; add `--write` to load into Postgres tables `sniper_events`, `sniper_tracks`, `sniper_submissions`, `sniper_submission_sponsors`, `sniper_awards`. Each load is one transaction. Uses `SNIPER_DATABASE_URL`, else `DATABASE_URL`.
- **Example event:** `scripts/tests/fixtures/sniper/testcon2026/` (synthetic).

### Phase 4 prep: metrics

`scripts/sniper/metrics.mjs` contains:

- AUC (per track, and pooled within tracks) and precision@k
- cluster bootstrap confidence ranges (resampling whole tracks or events)
- a calibration table, calibration error and Brier score
- lift over base rate
- the random, sponsor-count and description-length baselines
- the pass rule: the low end of the confidence range must beat the baseline

All of it is tested against hand-computed answers.

### Probe results (Cannes 2026, via Claude's web fetch tool)

| Question | Answer |
| --- | --- |
| Do project pages name the partner prize won? | **Yes**, sponsor + track (e.g. ENShell: "Chainlink - Best workflow with Chainlink CRE", plus "ETHGlobal Cannes 2026 Finalist"). Placing not confirmed. |
| Partner technologies used? | Not readable as text through the fetch tool (logos). **Check in a real browser.** |
| Prizes page? | Readable, but the fetch tool's copy missed at least one sponsor (Chainlink). Use a browser copy. |
| Full Cannes 2026 project list? | **Needs a real browser.** Do not build it from search results (biased toward winners). |
| Pre-event prize text? | Wayback snapshot exists from Apr 2, 2026: `http://web.archive.org/web/20260402201831/https://ethglobal.com/events/cannes2026/prizes` (open in a browser; Claude's tools can't read archive.org). |
| Finalist prize | 1,000 USDC per team member plus perks. |

---

## 3. Next steps once browser access works (Phase 1, then onward)

1. **Prizes page:** capture tracks from the Apr 2 Wayback snapshot (`phase: "pre-event"`) and the live page (`post-event`). Record sponsor, title, total, places/split, requirement and judging text.
2. **Project list:** page through `https://ethglobal.com/showcase?events=cannes2026` to get every project link. Record the organizer's total count if shown (for the coverage check).
3. **Each project page:** name, tagline, description, how it's made, partner technologies, and "Winner of" entries (match each to a track; finalist → `kind: "finalist"`).
4. Write to `data/ethglobal/cannes2026/`, run `pnpm sniper:load data/ethglobal/cannes2026`, fix errors, then `--write`.
5. Answer the open questions: are partner technologies listed, are placings shown, does coverage reach ≥95% of the reported count?
6. Then the remaining phases in `docs/sniper-plan.md`:
   - Phase 2: rough v0 sniper on pilot data
   - Phase 3: the other 2026 events plus 2024–25 history
   - Phase 4: judge test
   - Phase 5: track picker
   - Phase 6: idea generator v2
   - Phase 7: product
   - Phase 8: live scoring

**Rules that apply throughout:** test only on events after Dec 1, 2025 (GPT-5.5's knowledge cutoff), and report test and dev scores separately. Freeze the scorer before looking at results. No keyword lists in scoring. No new prompt strategies until Phase 4. Every eval runs offline from collected snapshots.

---

## 4. Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | run the app locally |
| `pnpm test` | API regression + Chrome smoke test (needs `pnpm dev` running; the smoke script uses the Mac Chrome path) |
| `pnpm test:eval` | 2025 fixture integrity |
| `pnpm test:sniper` | dataset validator + metrics tests (set `SNIPER_TEST_DATABASE_URL` to also test loading into a throwaway Postgres) |
| `pnpm eval:baseline` | no-model baseline, no API calls |
| `pnpm eval:strict <strategy>` | legacy strict eval on dev fixtures (calls the model; dev-only numbers) |
| `pnpm sniper:load <folder> [--write]` | validate / load one event |
