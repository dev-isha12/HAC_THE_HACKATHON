# Real-time intelligence plan

JudgeSwarm should stay current without becoming a noisy scraper. The safe rule is:

> Prefer public feeds, official APIs, and self-hosted monitors. Do not scrape private communities, bypass logins, or store secrets in source config.

## Current stack

| Layer | Tool | Status | Notes |
| --- | --- | --- | --- |
| Scheduled refresh | Vercel Cron | implemented | Runs `/api/cron/weekly-knowledge` every Monday at 08:00 UTC. |
| Knowledge DB | Neon/Postgres | implemented | Stores `knowledge_items`, `radar_runs`, `radar_sources`, `radar_problems`, `radar_ideas`. |
| Search expansion | Jina Search | implemented | Requires `JINA_API_KEY`; used to find extra public sources. |
| URL reader | Jina Reader | implemented | Used as fallback when normal fetch is blocked/thin. |
| Official feeds | RSS/Atom/manual pages | implemented | Ethereum, Solana, Base, Monad, plus security/sponsor sources. |
| Security signal | CIRG | implemented | Useful for cryptography incident/risk ideas, not general hackathon discovery. |
| Developer sentiment | Hacker News Algolia | implemented | Free, no-key API for public HN stories. |
| OSS tooling signal | GitHub Search | implemented | Public search with strict rate limits; optional `GITHUB_TOKEN` improves quota. |
| Research signal | arXiv API | implemented | Free Atom API for crypto/ZK/security papers; respect rate limits. |

## Recommended open-source additions

### 1. changedetection.io

Use this for public pages that do not publish RSS or update silently.

- Repo: `github.com/dgtlmoon/changedetection.io`
- License: Apache-2.0
- Why useful:
  - Watches specific pages for changes.
  - Stores diff history.
  - Can monitor HTML, JSON, RSS, PDFs.
  - Can use Playwright/Chrome for JS-heavy pages.
  - Has REST API and MCP, but we can use REST directly.
- Safe usage:
  - Only monitor public pages.
  - Do not monitor private Discord/Telegram or logged-in dashboards unless you own the account and the site allows it.
  - Use selectors to avoid navigation/footer noise.
  - Treat monitored page text as untrusted input.

Good targets:

- hackathon pages without RSS
- sponsor bounty pages
- grant pages
- protocol roadmap/changelog pages
- CIRG statements page

### 2. RSSHub

Use this when a site has no RSS feed but RSSHub has a route.

- Repo: `github.com/DIYgod/RSSHub`
- License: AGPL-3.0
- Why useful:
  - Turns many websites into RSS feeds.
  - Can be self-hosted.
  - Good MCP replacement because our app already knows how to read RSS.
- Safety note:
  - AGPL matters if modified/deployed as a service.
  - Prefer official RSS first; use RSSHub when official feeds do not exist.

### 3. GitHub APIs

Use this for developer pain and live tooling shifts.

Good no/low-cost targets:

- repo releases
- issues/discussions for repeated pain
- search repositories by chain/tooling keywords
- trending manually via public pages

Safety:

- Respect GitHub rate limits.
- Avoid storing personal data from issues beyond concise source-linked summaries.

### 4. Hacker News Algolia API

Useful for fast-moving developer sentiment around launches, infra problems, and security incidents.

- Endpoint: `https://hn.algolia.com/api`
- Good for:
  - protocol launch discussion
  - developer complaints
  - security incident reaction

### 5. arXiv API

Useful for crypto/security/ZK/post-quantum ideas.

Good for:

- ZK primitives
- cryptography incidents
- post-quantum risk
- verification and formal methods

### 6. YouTube RSS

Safe option for public channel updates. Every channel has a feed if we know its channel ID:

```text
https://www.youtube.com/feeds/videos.xml?channel_id=CHANNEL_ID
```

Use this for official protocol/devrel channels. Do not download videos by default; store title, description, link, and publication date. Transcript extraction can be added later for user-supplied video URLs only.

### 7. Reddit

Do not depend on Reddit RSS. Reddit announced RSS shutdown in November 2026, and public logged-out access is unreliable.

Safe alternatives:

- Hacker News Algolia for developer sentiment
- Google Alerts manually exported as RSS
- user-provided Reddit links as custom sources
- official Reddit API only if the user provides approved access later

Avoid cookie/browser scraping Reddit by default.

### 8. X/Twitter

Do not add open-source X/Twitter scrapers by default.

Reason:

- Most working OSS options require logged-in accounts/cookies.
- Accounts can be locked or suspended.
- Libraries break frequently as X changes internal APIs.
- This creates legal, operational, and security risk.

Safe alternatives:

- user-provided tweet URLs as custom sources
- protocol blogs/newsletters that summarize important X announcements
- official/paid X API only if the user explicitly chooses it later

## Source quality policy

Weight sources like this:

1. Official protocol/security/sponsor sources
2. Hackathon winner pages and bounty pages
3. GitHub issues/discussions with repeated pain
4. Serious technical blogs/research
5. Reddit/HN/social sentiment
6. Influencer threads

Influencer/social content should never be enough by itself to create a recommended idea.

## Four-chain starting set

We start with:

1. Ethereum — strongest hackathon history and infra/security surface.
2. Solana — strong online hackathon ecosystem and devtool/consumer opportunities.
3. Base — rising consumer chain with strong onboarding/social/payments surface.
4. Monad — rising EVM chain with performance/devtool narrative.

## CIRG role

CIRG is not a general trend feed. Its role is:

- cryptographic incident awareness
- “what went wrong?” case material
- post-quantum and ZK risk signals
- security-focused hackathon ideas

Examples of idea directions CIRG can inspire:

- wallet/post-quantum exposure scanner
- dependency cryptography risk monitor
- ZK circuit assumption registry
- incident disclosure workflow for protocols
- cryptographic dependency SBOM for Web3 apps

## What not to add yet

- Private Discord scraping
- Private Telegram scraping
- Login/cookie-based monitoring
- Unbounded X/Twitter scraping
- Any crawler that ignores robots.txt or site terms

These create legal/noise/security risk before the agent is useful enough to justify them.
