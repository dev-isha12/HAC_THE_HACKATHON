# Solana Hackathon Prediction Evaluation

This is the Solana-only evaluator. It takes inspiration from the ETH evaluator’s method, but it does **not** edit or import the ETH evaluator.

## Strictness rules

- Uses verified Solana/Colosseum fixtures only.
- Uses only pre-event information in the generation prompt.
- Does not load Neon/DB context by default.
- Disqualifies exact winner-name leaks.
- Penalizes generic dashboard/copilot/assistant ideas unless tied to a concrete Solana primitive.
- Scores unique winner coverage, so duplicate ideas cannot inflate results.
- Requires Solana-native primitive overlap for hits.

## Commands

List fixtures and strategies:

```bash
pnpm eval:solana -- --list
```

Run all Solana fixtures with the default strict hybrid strategy:

```bash
pnpm eval:solana
```

Run one fixture and one strategy:

```bash
pnpm eval:solana solana-breakout-2025 solanaNative
```

Run the strict strategy leaderboard:

```bash
pnpm eval:solana:strategies
```

Run selected strategies:

```bash
pnpm eval:solana:strategies solanaHybrid trackLiteral colosseumStartup
```

## Current fixtures

- `solana-renaissance-2024`
- `solana-radar-2024`
- `solana-breakout-2025`
- `solana-cypherpunk-2025`

## Current strategies

- `trackLiteral`
- `colosseumStartup`
- `solanaNative`
- `consumerMobilePayments`
- `infraDevtool`
- `antiGenericArtifact`
- `solanaHybrid`

## Main score

```text
strictScore = uniqueHits * 3 + uniqueNear - duplicatePenalty - leakPenalty - genericPenalty
```

A hit requires high weighted strict score, winner keyword overlap, and either Solana primitive overlap or exact track-family fit.
