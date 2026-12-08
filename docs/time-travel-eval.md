# Time-travel evaluation

> **Status (Dec 9, 2026):** the three scored fixtures are dev-only and their scores are not valid evidence (see the status note in `docs/blockchains/ethereum/evaluation.md`). Run `pnpm eval:baseline` to see the no-model baseline. The replacement evaluation is in `docs/sniper-plan.md`.

This is the harness for testing whether JudgeSwarm can predict hackathon-worthy ideas before seeing winners.

Run all included fixtures:

```bash
pnpm eval:past
```

Run one fixture:

```bash
pnpm eval:past unite-defi-2025
pnpm eval:past ethglobal-cannes-2025
pnpm eval:past ethglobal-taipei-2025
```

Run strict official score:

```bash
pnpm eval:strict sponsorLiteral
```

Run exploratory ensemble:

```bash
pnpm eval:strict:ensemble
```

The ensemble is useful for exploring strategy diversity, but it is **not** the official score because it can still over-represent repeated variants of the same archetype. Use `eval:strict sponsorLiteral` as the stricter headline number.

## What it does

For each fixture:

1. Uses only a hand-written pre-event brief.
2. Asks the model to generate 5 possible winning ideas.
3. Compares those ideas against known winners/finalists.
4. Reports hit-ish matches and missed winner patterns.

## Important limitation

This is not perfect time travel. The model may have latent knowledge of public winners from training or web-scale exposure.

To reduce leakage:

- the prompt only includes pre-event information
- actual winners are not included until after generation
- judge/winner evidence must be marked unknown unless present
- Neon/DB memory is disabled by default in the evaluator
- set `ALLOW_EVAL_DB=1` only when explicitly testing cutoff-filtered DB memory

Strict integrity check:

```bash
node scripts/tests/eth-eval-integrity.mjs
```

The goal is not to prove exact prediction. The goal is to find:

- where the agent’s ideas overlap with winners
- which winner patterns it missed
- which source knowledge would have helped

## Current fixtures

- `unite-defi-2025`
- `ethglobal-cannes-2025`
- `ethglobal-taipei-2025`

Solana/Colosseum archive scaffolding lives in:

```text
data/blockchains/solana/colosseum-archive.json
```

Known major online Solana hackathons:

- Solana Riptide 2022
- Solana Summer Camp 2022
- Solana Sandstorm 2023
- Solana Grizzlython 2023
- Solana Hyperdrive 2023
- Solana Renaissance 2024
- Solana Radar 2024
- Solana Breakout 2025
- Solana Cypherpunk 2025

These are not included in default scoring until actual winners/finalists are filled in.

Add more fixtures as we collect reliable historical winner data.

## ETH event fixture backfill

Ethereum event archive:

```text
data/blockchains/ethereum/events.json
```

The archive includes online ETHGlobal events plus India-accessible Ethereum events such as:

- ETHGlobal Mumbai 2026
- ETHIndia 2024
- ETHIndiaVilla 2025

Generate candidate fixture files:

```bash
pnpm backfill:eth-fixtures
```

Generate one event:

```bash
pnpm backfill:eth-fixtures ethonline-2025
```

Output:

```text
data/fixtures/ethereum/*.json
```

These files are intentionally marked:

```json
"verified": false
```

Do not score them until actual winners/finalists and bounty tracks are manually verified.
