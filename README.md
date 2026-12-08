# JudgeSwarm Radar

A local-first Web3 hackathon idea intelligence MVP.

It fetches high-signal public sources, asks GPT to extract chain problems and generate a 3-idea knowledge-backed shortlist, then uses Gemini Decision or local heuristics for brutal scoring.

Roadmap: the "hackathon sniper" rebuild (event link in, 5 highest-odds ideas out) and its evaluation rules are in [`docs/sniper-plan.md`](docs/sniper-plan.md).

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

# Optional for now. Without this, JudgeSwarm uses local brutal scoring heuristics.
GEMINI_API_KEY=""

# Optional Neon/Postgres memory.
DATABASE_URL="..."

# Required on deployments, optional locally (see "Access control").
APP_PASSWORD="..."
CRON_SECRET="..."
```

See `.env.example` for every supported variable.

Then run:

```bash
pnpm dev
```

Open the local URL from the terminal.

## What Phase 1 includes

- Curated source registry for ETHGlobal, Devpost, DoraHacks, Ethereum, Solana, Base, Monad, Chainlink, Circle, Wormhole, GitHub, and Ethereum Magicians.
- Custom source input for hackathon URLs, blogs, docs, or winner posts.
- GPT synthesis into chain problems and 3 project ideas.
- Gemini Decision scoring when `GEMINI_API_KEY` or `GOOGLE_API_KEY` is available.
- Local brutal heuristic scoring when Gemini Decision is not available.
- Keyless Jina Search for extra source discovery.
- Jina Reader fallback when normal page fetches are blocked or too thin.
- Optional Neon/Postgres persistence through `DATABASE_URL`.
- Brutal idea cards with “why it can win” and “why it should not win.”
- Local run memory in `.judgeswarm/`.

## Honest limitations

- Web search expansion uses Jina Search and only runs when `JINA_API_KEY` is set. Otherwise it reads the seeded URLs and custom URLs only.
- Custom source URLs must resolve to public internet addresses; localhost, private-network and cloud-metadata addresses are refused (including via redirects).
- Source fetching is basic HTML/text extraction, not a full crawler.
- X/Twitter, Reddit, YouTube transcripts, and Colosseum Copilot are not wired yet.
- If `AZURE_OPENAI_API_KEY` or `OPENAI_API_KEY` is missing, ideas are placeholders.
- If `GEMINI_API_KEY` or `GOOGLE_API_KEY` is missing, scoring uses local heuristics instead of Gemini Decision. This is expected for now.

## Access control

- `APP_PASSWORD`: when set, the whole app asks for HTTP Basic auth (any username, this password). On a Vercel deployment without it, the app returns 503 instead of running open, because `/api/radar` spends model credits and fetches URLs on the server.
- `CRON_SECRET`: refresh, backfill and cron routes require `Authorization: Bearer $CRON_SECRET`. Vercel Cron sends this header automatically. On a deployment without it, those routes are disabled.
- Locally, with neither variable set, everything stays open so `pnpm dev` works as before.

## Neon setup

Add your Neon pooled connection string:

```bash
DATABASE_URL="postgresql://..."
DATABASE_SSL="true"
```

The app creates these tables automatically on the first successful run:

- `radar_runs`
- `radar_sources`
- `radar_problems`
- `radar_ideas`

If Neon fails, the run still completes and saves locally to `.judgeswarm/` (on Vercel: the temp dir, which is not persistent). If the local save fails too, the run still returns, with a warning.

## Phase 2 MCPs to add later

When you are ready, add these through OpenCode:

```bash
opencode mcp add firecrawl --url https://mcp.firecrawl.dev/v2/mcp
opencode mcp add context7 --url https://mcp.context7.com/mcp
```

Then run `/mcps` in OpenCode and sign in if required.

## Knowledge refresh

The app can maintain a chain-specific knowledge DB for:

- Ethereum
- Solana
- Base
- Monad

Manual weekly refresh:

```bash
curl -X POST http://localhost:3000/api/knowledge/refresh \
  -H "Content-Type: application/json" \
  -d '{"mode":"weekly"}'
```

Backfill up to the last year:

```bash
curl -X POST http://localhost:3000/api/knowledge/refresh \
  -H "Content-Type: application/json" \
  -d '{"mode":"backfill"}'
```

Production weekly cron is configured in `vercel.json`:

```text
0 8 * * 1
```

If `CRON_SECRET` is set, call cron/manual refresh routes with:

```bash
Authorization: Bearer $CRON_SECRET
```

Knowledge stats:

```bash
curl http://localhost:3000/api/knowledge/stats
```

Winner pattern refresh:

```bash
curl -X POST http://localhost:3000/api/winners/refresh
```

Broader historical winner corpus backfill:

```bash
curl -X POST http://localhost:3000/api/winners/backfill
```

See `docs/realtime-intelligence.md` for the open-source real-time monitoring plan and safety rules.

## Core rule

JudgeSwarm should not be agreeable. If an idea is generic, fake-crypto, crowded, or unsupported, it should say so.
