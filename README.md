# JudgeSwarm Radar

A local-first Web3 hackathon idea intelligence MVP.

It fetches high-signal public sources, asks GPT to extract chain problems and generate 10 ideas, then uses JEV/TypeSafe for fast structured scoring and a brutal judge council.

## Setup

```bash
pnpm install
cp .env.example .env.local
```

Edit `.env.local`:

```bash
AZURE_OPENAI_API_KEY="..."
AZURE_OPENAI_BASE_URL="https://neatlogs-projects.openai.azure.com/openai/v1"
AZURE_OPENAI_MODEL="gpt-5.5"
TYPESAFE_API_KEY="..."
```

Then run:

```bash
pnpm dev
```

Open the local URL from the terminal.

## What Phase 1 includes

- Curated source registry for ETHGlobal, Devpost, DoraHacks, Ethereum, Solana, Base, Monad, Chainlink, Circle, Wormhole, GitHub, and Ethereum Magicians.
- Custom source input for hackathon URLs, blogs, docs, or winner posts.
- GPT synthesis into chain problems and 10 project ideas.
- JEV scoring for problem reality, crypto necessity, novelty, sponsor fit, judge risk, kill probability, and verdict.
- Brutal idea cards with “why it can win” and “why it should not win.”
- Local run memory in `.judgeswarm/`.

## Honest limitations

- This does not yet have web search MCPs. It reads the seeded URLs and custom URLs only.
- Source fetching is basic HTML/text extraction, not a full crawler.
- X/Twitter, Reddit, YouTube transcripts, and Colosseum Copilot are not wired yet.
- If `AZURE_OPENAI_API_KEY` or `OPENAI_API_KEY` is missing, ideas are placeholders.
- If `TYPESAFE_API_KEY` is missing, scoring uses local heuristics instead of JEV.

## Phase 2 MCPs to add later

When you are ready, add these through OpenCode:

```bash
opencode mcp add firecrawl --url https://mcp.firecrawl.dev/v2/mcp
opencode mcp add context7 --url https://mcp.context7.com/mcp
```

Then run `/mcps` in OpenCode and sign in if required.

## Core rule

JudgeSwarm should not be agreeable. If an idea is generic, fake-crypto, crowded, or unsupported, it should say so.
