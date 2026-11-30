# Time-travel evaluation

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

The goal is not to prove exact prediction. The goal is to find:

- where the agent’s ideas overlap with winners
- which winner patterns it missed
- which source knowledge would have helped

## Current fixtures

- `unite-defi-2025`
- `ethglobal-cannes-2025`
- `ethglobal-taipei-2025`

Add more fixtures as we collect reliable historical winner data.
