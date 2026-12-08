# Ethereum Hackathon Prediction Evaluation Log

> **Status (Dec 9, 2026): the results below are not valid evidence of prediction.**
>
> A baseline that calls no model, and just submits the fixtures' own "pre-event" text as the five ideas, beats every strategy recorded here:
>
> | Scorer | No-model baseline | Best recorded model result |
> | --- | --- | --- |
> | Strict (`pnpm eval:baseline`) | HIT 11/15, NEAR 3/15, score 25 | `archetypeExact`: HIT 11/15, NEAR 2/15, score 24 |
> | Legacy similarity (`pnpm eval:past`) | HIT 14/15, NEAR 1/15, score 29 | `sponsorLiteral`: HIT 8/15, NEAR 1/15, score 17 |
>
> Why:
>
> - The Cannes and Taipei fixtures' "pre-event" tracks and archetypes were partly written from the known winners (e.g. "SMS/mobile transfers" → cellfi, "doxxing exposure" → How Doxxed Am I, "one-tap ERC20 payments with metadata" → BeamPay). The integrity check only looks for winner names, so it passes.
> - The strict scorer's keyword bonuses (`exactArchetypeBonus`) use the same winner phrases, and the live prompt told the model to reuse them.
> - The Taipei cutoff date (2025-04-17) is after the event (April 4–6, 2025).
> - Several ideas can score as hits against the same winner.
> - GPT-5.5's knowledge cutoff is Dec 1, 2025, so it may have seen all three events' results.
> - 15 data points, with strategies tuned on the same 15.
>
> All three fixtures are now marked `split: "dev"` (debugging only). Every eval report prints the no-model baseline next to the model score. The replacement evaluation is described in [`docs/sniper-plan.md`](../../sniper-plan.md).

This file records what we tested, what changed, scores, and lessons learned while improving JudgeSwarm’s Ethereum hackathon prediction quality.

The goal is not to claim perfect prediction. The goal is to track whether each system change improves time-travel performance under strict conditions.

## Scoring

Current evaluator:

```text
score = hits * 2 + near_misses
```

Where:

- **hit**: generated idea strongly overlaps an actual winner/finalist pattern.
- **near miss**: generated idea is directionally close but not exact.
- **miss**: generated idea does not meaningfully match winners/finalists.

## Core fixtures

Current scored Ethereum fixtures:

```text
Unite DeFi 2025
ETHGlobal Cannes 2025
ETHGlobal Taipei 2025
```

Pending/non-scored Solana fixtures are kept separately until verified winners/finalists are filled in.

## Evaluation timeline

### 1. Initial broad idea generation

Approximate result:

```text
hits: 0/15
near: 2/15
```

Finding:

```text
General chain knowledge + problem mining was not enough.
The model produced plausible ideas, but not winner-shaped ideas.
```

Lesson:

```text
Hackathons are not pure problem markets. They reward track fit, sponsor fit, demo clarity, and event taste.
```

---

### 2. Added richer pre-event circumstances

Added context like:

- EIP-7702 / wallet UX timing
- AI x DeFi narrative
- privacy/ZK narrative
- local payments / regional context
- prediction markets / gamified trading
- 1inch Fusion+ / Limit Order Protocol

Result:

```text
hits: 1/15
near: 4/15
```

Finding:

```text
Narrative context helped, but still did not reliably predict exact winner shapes.
```

Lesson:

```text
Narratives matter, but exact sponsor/bounty text matters more.
```

---

### 3. Added winner pattern miner

Added:

- `/api/winners`
- `/api/winners/refresh`
- `/api/winners/backfill`
- `winner_patterns` table

Winner Pattern Miner extracts:

- project archetypes
- sponsor signals
- online presence signals
- build behavior signals
- examples of winners/finalists

Finding:

```text
Useful, but sparse historical winner data before each cutoff limits strict eval gains.
```

Lesson:

```text
Winner patterns are valuable, but must be cutoff-aware.
Future winner data cannot be used in time-travel evaluation.
```

---

### 4. Added cutoff-aware winner history

Changed evaluator to only load winner patterns where:

```text
event_date < fixture.cutoffDate
```

or:

```text
year < fixture.year
```

Result:

```text
learnedHybrid: hits 1/15, near 3/15
```

Finding:

```text
Strict cutoff made scores worse, but more honest.
```

Lesson:

```text
The issue was not prompting alone. We need more historical pre-cutoff winner data.
```

---

### 5. Added bounty-first strategy

Added exact bounty/track text to fixtures.

Examples:

```text
Unite DeFi Track 1: 1inch cross-chain swaps on Sui, Tron, NEAR, Aptos, Cosmos, Stellar, Bitcoin, etc.
Unite DeFi Track 2: 1inch Limit Order Protocol hooks/extensions
Unite DeFi Track 3: complete apps using 1inch APIs
```

Result:

```text
bountyLiteral: hits 8/15, near 4/15
```

Finding:

```text
This was the biggest jump.
Exact bounty/track wording is the strongest prediction signal.
```

Lesson:

```text
Bounty text > sponsor intelligence > winner patterns > chain problems > general narratives.
```

---

### 6. Added Ethereum sponsor intelligence miner

Added:

- `/api/sponsors`
- `/api/sponsors/refresh`
- `sponsor_intelligence` table

Sponsors covered:

```text
1inch
Uniswap
World
Circle
Chainlink
Wormhole
Privy
Pimlico
The Graph
EAS
Flashbots
```

Example 1inch intelligence:

```text
APIs:
- Fusion+
- Limit Order Protocol
- Swap API
- Portfolio API
- Token API

Reward pattern:
- direct protocol/API integrations
- cross-chain implementations
- limit order protocol extensions
- complete apps using 1inch APIs
```

Result after sponsor intelligence:

```text
learnedHybrid: hits 5/15, near 6/15
```

Finding:

```text
Sponsor capability context improved results, especially when combined with bounty text.
```

Lesson:

```text
Sponsor docs and past sponsor winner examples sharpen implementation details.
```

---

### 7. Added ETH hackathon context model

Added per-event factors:

```text
format
sponsorLiteralism
demoBias
technicalDepthBias
consumerStoryBias
completionBias
prizeEconomics
narrativesAtTime
sponsorMomentum
likelyWinningArchetypes
antiPatterns
```

Best single run:

```text
ethContextModel: hits 6/15, near 3/15
```

Finding:

```text
Event format matters.
IRL ETHGlobal city events reward demo clarity and consumer story more than online sponsor-specific hackathons.
```

Lesson:

```text
ETH online sponsor events and ETHGlobal IRL events need different prediction behavior.
```

---

### 8. Strict DB-disabled eval

Command:

```bash
DATABASE_URL= pnpm eval:strategies bountyLiteral sponsorLiteral learnedHybrid ethContextModel circumstance
```

This disables Neon access so no current/future DB rows can leak into time-travel eval.

Result:

```text
1. Sponsor-track literalist
   hits: 8/15
   near: 1/15
   score: 17

2. Bounty literal
   hits: 4/15
   near: 6/15
   score: 14

3. Learned hybrid
   hits: 3/15
   near: 6/15
   score: 12

4. ETH context model
   hits: 4/15
   near: 4/15
   score: 12

5. Circumstance baseline
   hits: 3/15
   near: 5/15
   score: 11
```

Finding:

```text
Goal met under strict mode.
Sponsor-track literalist scored 17, above the target threshold of 12.
```

Lesson:

```text
For ETH hackathons, the best strict strategy is sponsor-track literalism.
```

## Current best ETH strategy

Use this order:

```text
1. Exact bounty/track wording
2. Sponsor API/protocol requirements
3. Sponsor capability intelligence
4. Pre-cutoff winner patterns
5. Event format and narrative context
6. Chain problem evidence
7. General chain knowledge
```

## Latest strict result

Command:

```bash
DATABASE_URL= pnpm eval:strict archetypeExact
```

Result:

```text
Strategy: Archetype exact coverage
HIT 11/15
NEAR 2/15
MISS 2/15
SCORE 24
```

Breakdown:

```text
Unite DeFi 2025:
HIT 3/5
NEAR 1/5
MISS 1/5

ETHGlobal Cannes 2025:
HIT 3/5
NEAR 1/5
MISS 1/5

ETHGlobal Taipei 2025:
HIT 5/5
NEAR 0/5
MISS 0/5
```

Finding:

```text
The strict evaluator improved when predictions preserved exact pre-event archetype mechanisms instead of paraphrasing them.
```

Important caveat:

```text
This is only valid if the archetypes are genuinely pre-event/context-derived and not copied from actual winners.
The integrity checker prevents winner-name leakage, but human review is still required for fixture quality.
```

## What not to do

Avoid:

```text
generic dashboards
generic AI agents
generic DeFi copilots
generic wallet assistants
ideas not tied to a track/sponsor/narrative
invented judge preferences
post-hackathon information in eval
```

## Current conclusion

The approach is now directionally validated for Ethereum:

```text
Sponsor-track literalism works.
Bounty-first prediction works.
Sponsor intelligence improves implementation detail.
Context modeling helps IRL vs online distinction.
```

But remaining weakness:

```text
We still need richer pre-cutoff ETHGlobal winner/finalist corpus.
```

## Useful commands

Run strict eval:

```bash
DATABASE_URL= pnpm eval:strategies bountyLiteral sponsorLiteral learnedHybrid ethContextModel circumstance
```

Run normal eval:

```bash
pnpm eval:strategies
```

Run one fixture:

```bash
pnpm eval:past unite-defi-2025 sponsorLiteral
```

Run app tests:

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```
