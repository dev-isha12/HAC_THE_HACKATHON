# JudgeSwarm Hackathon Sniper: Plan

_Last updated: Dec 9, 2026. Scope: Ethereum hackathons, ETHGlobal first._

## Goal

Give the sniper one ETH hackathon (event link). It returns the **5 ideas with the highest odds of winning**.

- **Odds mean:** the chance the idea wins its targeted prizes **if it is built as well as past winners built theirs**. Team size, skills and time left are not inputs and do not affect the ranking.
- **Ranking options** (every idea shows all three numbers):
  - **Chance of winning at least one prize** (default; this is the original goal).
  - **Expected prize money:** odds × prize, summed over every partner and main-track prize the idea can enter.
  - **Finalist odds:** chance of reaching the event's top 10.
- **The 5 ideas cover at least 3 different tracks**, so one crowded track can't sink all five.
- **Until the judge test (Phase 4) passes, outputs are rankings marked "uncalibrated", not percentages.**

### Output per idea

- Targeted tracks (including stacked partner prizes, within the event's per-project limit)
- Chance of at least one prize, expected prize money, finalist odds (or "uncalibrated" ranks)
- What the winning version must include: how deeply past winners of that sponsor integrated, and what their demo showed
- The most similar past winners and losers, with links
- The strongest reason it loses

## How the sniper works

1. **Read the event:** tracks, prize amounts and structure (1st/2nd/3rd vs. split pools), winners per track, requirement text, per-project prize limit.
2. **Measure competition:** per sponsor, how many past submissions used their tech and how many won. Gives prize money per competing team per track.
3. **Learn what each sponsor rewards** from real past winners of their prizes, not model guesses.
4. **Generate ~30 candidates** aimed at the best tracks, including ideas that stack 2–3 compatible partner prizes.
5. **Score candidates:** odds per track from the judge, crowding (similar past submissions), and a novelty penalty for near-copies of past winners for the same sponsor.
6. **Pick 5** by the chosen ranking, spread across at least 3 tracks.

Sponsors with no history fall back to their track text and docs only, marked low confidence.

## Phases

| # | Phase | Status |
| --- | --- | --- |
| 0 | Clean-up | Done (Dec 9, 2026) |
| 1 | Pilot data: Cannes 2026 | In progress: format, schema, loader done; probe partly answered; full collection needs a real browser session |
| 2 | v0 sniper (rough, not validated) | Not started |
| 3 | Full data | Not started |
| 4 | Judge test | Metrics library ready (`scripts/sniper/metrics.mjs`); needs data |
| 5 | Track picker v1 | Not started |
| 6 | Idea generator v2 | Not started |
| 7 | Product | Not started |
| 8 | Live scoring + more platforms | Not started |

### Phase 0: Clean-up (done)

- Custom source URLs are checked before fetching; localhost, private-network and cloud-metadata addresses are refused, including via redirects (`src/lib/url-safety.ts`).
- Refresh/cron routes fail closed on deployments without `CRON_SECRET`. Optional `APP_PASSWORD` Basic auth for the whole app; a deployment without it returns 503 (`src/proxy.ts`).
- A failed local memory save no longer turns a finished run into a 500; it becomes a warning. Vercel runs write to the temp dir.
- Recurring-problem severity is ranked high > medium > low instead of alphabetically.
- `strategyProfile` from API requests is validated; several chain families infer "mixed".
- Removed the lessons that told the live prompt to reuse 2025 winner mechanisms (`src/lib/prediction-lessons.ts`).
- The three 2025 fixtures are `split: "dev"`. Every eval report prints a dev-set warning and the no-model baseline (`pnpm eval:baseline`).
- `.env.example` added; README updated.

### Phase 1: Pilot data, Cannes 2026

1. **Ask ETHGlobal first** for a data export or permission to collect showcase data (draft email prepared). Their terms on automated access could not be found.
2. **Probe a handful of pages** (blocked: ETHGlobal's Cloudflare check needs a person to clear it in the browser) and answer:
   - Does the showcase list every Cannes 2026 project?
   - Does each project page name the specific partner prizes it won, or only "finalist"?
   - Is there any record of which prizes each project applied for?
   - Do Wayback Machine snapshots of the prizes page from before Apr 3, 2026 exist? **Yes:** the prizes page was captured on Apr 2, 2026 (20:18 UTC). Claude's web tools can't read archive.org, so these are opened in your browser.
3. **Schema** (done): per-event files in `data/ethglobal/<eventId>/` (format in `data/ethglobal/README.md`), validated and loaded by `pnpm sniper:load <folder> [--write]` into `sniper_events`, `sniper_tracks`, `sniper_submissions`, `sniper_submission_sponsors`, `sniper_awards`. Loads are all-or-nothing per event. Tested with `pnpm test:sniper`.
4. **Collector for one event**, run slowly through the built-in browser on your Mac. Claude cannot solve Cloudflare checks; you clear them when they appear.
5. **Exit criteria:** all Cannes 2026 submissions stored with sponsor tags and award labels; a written answer to each probe question.

**Probe results so far (Dec 9, 2026, via Claude's web fetch tool, which reads stored copies of ethglobal.com):**

| Question | Answer |
| --- | --- |
| Do project pages name the partner prize won? | **Yes.** "Winner of" lists sponsor + track, e.g. ENShell: "Chainlink - Best workflow with Chainlink CRE" and "ETHGlobal Cannes 2026 Finalist". Place (1st/2nd) not confirmed yet. |
| Partner technologies each project used? | Not readable as text through the fetch tool (shown as logos). Needs a real browser to check the page structure. This matters: it is the competition denominator and the sponsor-count baseline. |
| Prizes page readable? | Yes (post-event copy): sponsors, track names, amounts and splits. The extraction missed at least one sponsor (Chainlink), so fetch-tool output is incomplete and must be checked against a browser copy. Per-project prize limit not stated. |
| Showcase list for one event? | Not readable by the fetch tool. The general showcase pages (~33 projects each, mixed events, no links) can't give a complete list. **A complete Cannes 2026 list needs a real browser session.** Collecting via search results is ruled out: search favours winners, which would bias the dataset. |
| Record of which prizes each project applied for? | Not seen on project pages. |
| Pre-event prizes text? | Wayback Machine snapshot from Apr 2, 2026 exists; Claude's tools can't read archive.org, so it must be opened in a browser. |
| Finalist prize | Cannes 2026 finalists received 1,000 USDC per team member plus perks (flight reimbursement, hoodie, AWS credits, ETHGlobal Plus discount). |

Blocker: Claude's built-in browser gets ETHGlobal's Cloudflare check, which only a person can clear; the Claude in Chrome extension is not connected yet.

### Phase 2: v0 sniper (rough)

- Track picker on raw counts from the pilot data plus the current idea generator.
- Labelled "not validated" everywhere it appears.
- Use it on the next ETH event you enter, and start the live log (Phase 8 rules).

### Phase 3: Full data

- Remaining finished 2026 ETHGlobal events: HackMoney 2026 (online), New York, Lisbon, Tokyo, Mumbai, and any online events that have finished. These are the **test** events.
- 2024–2025 ETHGlobal events as **history** (training data for stats, never test).
- Each event's finalist list as well as partner prize winners.

### Phase 4: Judge test

- Score every real submission per track; check whether actual winners rank at the top.
- **Score idea summaries, not write-ups:** cut each submission to a short summary shaped like a generated idea (same length, no build details, no links), so the judge can't win by reading polish.
- **Baselines:** random order, number of sponsor integrations, description length.
- **Memory probe per event:** give the judge only project names and the event and ask "did this win?". Above chance means the judge has seen that event's results; flag that event for the judge. Project names are removed in the real test. (Gemini Decision 1 launched Nov 11, 2026; its knowledge cutoff is not documented.)
- **Calibration:** of submissions given ~20%, do ~20% win?
- Run on both labels: partner prize won, and finalist.
- **Tooling (done):** `scripts/sniper/metrics.mjs` has AUC (per track and pooled within tracks), precision@k, cluster bootstrap confidence ranges (resampling whole tracks/events), calibration table and error, Brier score, lift over base rate, the three baselines, and the gate rule. Tested against hand-computed answers.
- **Gate:** the low end of the confidence range must beat the sponsor-count baseline. If not, replace the judge (a scorer trained on history, or TypeSafe as a second judge) before continuing.

### Phase 5: Track picker v1

- Per-track odds model from history: submissions per sponsor, prizes per sponsor, repeat sponsors, parsed prize structures.
- **Walk-forward test:** for each test event, use only data from earlier events, rank its tracks, compare with the real prize-money-per-team figures.

### Phase 6: Idea generator v2

- Generate from real pre-event track text (captured before the event, or a pre-event snapshot) plus real past winners for that sponsor.
- Novelty penalty for near-copies of past winners and submissions for the same sponsor.
- **Test:** for each generated idea, find the most similar real submissions at that test event; compare how often they won with the event's base rate, computed within the same sponsor.
- Must beat the no-model baseline. Run every configuration at least 3 times and report the spread.
- Delete the hand-written keyword lists in `scripts/evaluate-strict.mjs` once this test replaces it.

**Fallback rule:** if generated ideas don't land near winners more than chance (the confidence range includes 1× the base rate), the product becomes the track picker plus "what past winners of this sponsor did", labelled honestly. Decided in advance so the result can't be argued away.

### Phase 7: Product

- Replace the 3-idea flow and the builder profile with: event link in, 5 sniper picks out (output fields above).

### Phase 8: Live scoring and more platforms

- Before every ETH hackathon starts, commit the 5 picks to git (timestamped), then score them after results.
- Only after ETHGlobal works end to end: ETHIndia/Devfolio, then DoraHacks.

## Rules for the whole project

1. **Two scores in every report:** test (events after the generator model's knowledge cutoff; GPT-5.5: Dec 1, 2025) and dev (earlier events; may be inflated by model memory). Never merged into one headline number. If the model changes, the line moves to its cutoff.
2. **Freeze before looking:** record the scorer's commit hash before looking at any test event's results.
3. **No hand-written keyword lists** in scoring.
4. **No new prompt strategies** until Phase 4 is done.
5. **Pass marks use confidence ranges:** a stage passes only if the low end of its range beats the baseline. Proposed marks: judge AUC ≥ 0.65 and above the sponsor-count baseline; generated ideas' neighbours win at ≥ 2× the base rate.
6. **Every eval runs offline** from collected snapshots. No live web search during evaluation (search results would contain post-event winners).
7. **Every stored page keeps its capture date** and a pre-event/post-event flag. Prize pages viewed after an event can contain post-event edits (Tokyo 2026's prizes page now shows the finalist pack).
8. **The no-model baseline appears in every report.**

## Known unknowns

- ~~Whether project pages name the partner prizes won~~ Answered: yes (sponsor + track name).
- Whether project pages expose partner technologies used, in a form a browser can read.
- Whether any record of prize applications exists (affects the competition estimate).
- ETHGlobal's terms on automated collection (asking them first).
- Whether pre-event Wayback snapshots exist for each prizes page.
- Gemini Decision 1's knowledge cutoff (handled by the memory probe).
- Per-project partner prize limit for each event (was 3 at ETHOnline 2023; read per event).

## What this cannot promise

The odds assume winner-level execution. Whether a real build wins still depends on execution, and live scoring adds only a few data points a year.
