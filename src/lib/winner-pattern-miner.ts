import { createHash } from "node:crypto";
import { getRealEnv } from "./env";
import { fetchSources } from "./fetch-sources";
import { getOpenAiBaseUrl, getOpenAiModel } from "./openai";
import { listWinnerPatterns, persistWinnerPatterns } from "./database";
import type { SourceSeed, WinnerPattern, WinnerPatternRefreshResult } from "./types";

type WinnerSource = {
  ecosystem: WinnerPattern["ecosystem"];
  hackathon: string;
  year: number | null;
  eventDate: string | null;
  title: string;
  url: string;
  source: string;
};

type GptWinnerPattern = {
  ecosystem: WinnerPattern["ecosystem"];
  hackathon: string;
  year: number | null;
  eventDate?: string | null;
  sourceUrl: string;
  pattern: string;
  projectArchetypes: string[];
  sponsorSignals: string[];
  onlinePresenceSignals: string[];
  buildBehaviorSignals: string[];
  winnerExamples: string[];
  confidence: WinnerPattern["confidence"];
};

const SEEDED_WINNER_SOURCES: WinnerSource[] = [
  {
    ecosystem: "Ethereum",
    hackathon: "Unite DeFi 2025",
    year: 2025,
    eventDate: "2025-08-11T00:00:00.000Z",
    title: "1inch reveals Unite DeFi hackathon winners",
    url: "https://1inch.com/blog/post/1inch-reveals-hackathon-winners",
    source: "seed",
  },
  {
    ecosystem: "Ethereum",
    hackathon: "ETHGlobal Cannes 2025",
    year: 2025,
    eventDate: "2025-07-07T00:00:00.000Z",
    title: "Top 10 Finalist Projects from ETHGlobal Cannes",
    url: "https://www.techflowpost.com/en-US/article/26828",
    source: "seed",
  },
  {
    ecosystem: "Ethereum",
    hackathon: "ETHGlobal Taipei 2025",
    year: 2025,
    eventDate: "2025-04-21T00:00:00.000Z",
    title: "ETHGlobal Taipei closing ceremony finalist demos",
    url: "https://www.youtube.com/watch?v=r8Lq_yMwEuM",
    source: "seed",
  },
  {
    ecosystem: "Ethereum",
    hackathon: "ETHOnline 2025",
    year: 2025,
    eventDate: "2025-10-31T00:00:00.000Z",
    title: "ETHOnline 2025 event themes and judges",
    url: "https://ethglobal.com/events/ethonline2025",
    source: "seed",
  },
  {
    ecosystem: "Ethereum",
    hackathon: "ETHGlobal Trifecta 2025",
    year: 2025,
    eventDate: "2025-03-26T00:00:00.000Z",
    title: "ETHGlobal Trifecta event page",
    url: "https://ethglobal.com/events/trifecta",
    source: "seed",
  },
  {
    ecosystem: "Ethereum",
    hackathon: "ETHGlobal NYC ASI track 2025",
    year: 2025,
    eventDate: "2025-08-20T00:00:00.000Z",
    title: "ASI ETHGlobal NYC winners review",
    url: "https://superintelligence.io/ethglobal-nyc-winners/",
    source: "seed",
  },
  {
    ecosystem: "Ethereum",
    hackathon: "ETHIndia 2024",
    year: 2024,
    eventDate: "2024-12-08T00:00:00.000Z",
    title: "ETHIndia 2024 winners and prizes",
    url: "https://medalist.build/hackathons/devfolio/ethindia2024",
    source: "seed",
  },
  {
    ecosystem: "Ethereum",
    hackathon: "ETHIndiaVilla 2025",
    year: 2025,
    eventDate: "2025-12-01T00:00:00.000Z",
    title: "ETHIndiaVilla 2025 winners and prizes",
    url: "https://medalist.build/hackathons/devfolio/ethindia-villa",
    source: "seed",
  },
  {
    ecosystem: "Ethereum",
    hackathon: "ETHGlobal Mumbai 2026",
    year: 2026,
    eventDate: "2026-11-07T00:00:00.000Z",
    title: "ETHGlobal Mumbai 2026 winners and results",
    url: "https://medalist.build/hackathons/ethglobal/mumbai",
    source: "seed",
  },
  {
    ecosystem: "Ethereum",
    hackathon: "ETHGlobal Mumbai 2026",
    year: 2026,
    eventDate: "2026-11-13T00:00:00.000Z",
    title: "ETHGlobal Mumbai 2026 recap and engineering signals",
    url: "https://streameth.org/stories/ethglobal-mumbai-recap",
    source: "seed",
  },
  {
    ecosystem: "Solana",
    hackathon: "Superteam Earn",
    year: null,
    eventDate: null,
    title: "Superteam Earn bounties",
    url: "https://earn.superteam.fun/",
    source: "seed",
  },
  {
    ecosystem: "Solana",
    hackathon: "Solana Hackathons",
    year: null,
    eventDate: null,
    title: "Solana hackathons index",
    url: "https://hackathons.solana.com/",
    source: "seed",
  },
  {
    ecosystem: "Monad",
    hackathon: "Monad Hackathons",
    year: 2026,
    eventDate: "2026-01-01T00:00:00.000Z",
    title: "Monad hackathons",
    url: "https://monad.xyz/developers/hackathons",
    source: "seed",
  },
];

const SEARCH_QUERIES = [
  { ecosystem: "Solana" as const, query: "Superteam Solana hackathon winners project demo GitHub blog" },
  { ecosystem: "Solana" as const, query: "Colosseum Solana hackathon winners project patterns" },
  { ecosystem: "Ethereum" as const, query: "ETHGlobal winners finalist projects sponsor bounty patterns 2025" },
  { ecosystem: "Base" as const, query: "Base hackathon winners onchain summer projects sponsor" },
  { ecosystem: "Monad" as const, query: "Monad hackathon winners projects bounty" },
];

const BACKFILL_SEARCH_QUERIES = [
  ...SEARCH_QUERIES,
  { ecosystem: "Solana" as const, query: "Solana Riptide 2022 hackathon winners projects" },
  { ecosystem: "Solana" as const, query: "Solana Summer Camp 2022 hackathon winners projects" },
  { ecosystem: "Solana" as const, query: "Solana Sandstorm 2023 virtual hackathon winners projects" },
  { ecosystem: "Solana" as const, query: "Solana Grizzlython 2023 hackathon winners projects" },
  { ecosystem: "Solana" as const, query: "Solana Hyperdrive 2023 hackathon winners projects" },
  { ecosystem: "Solana" as const, query: "Solana Renaissance hackathon winners Colosseum" },
  { ecosystem: "Solana" as const, query: "Solana Radar hackathon winners Colosseum projects" },
  { ecosystem: "Solana" as const, query: "Solana Breakout 2025 hackathon winners Colosseum projects" },
  { ecosystem: "Solana" as const, query: "Solana Cypherpunk 2025 hackathon winners Colosseum projects" },
  { ecosystem: "Solana" as const, query: "Solana Grizzlython winners project patterns" },
  { ecosystem: "Solana" as const, query: "Solana Summer Camp hackathon winners projects" },
  { ecosystem: "Ethereum" as const, query: "ETHGlobal ETHOnline winners finalist projects sponsor bounties" },
  { ecosystem: "Ethereum" as const, query: "ETHGlobal HackMoney winners DeFi projects sponsor tracks" },
  { ecosystem: "Ethereum" as const, query: "ETHGlobal Agentic Ethereum finalists winners projects" },
  { ecosystem: "Ethereum" as const, query: "ETHGlobal Open Agents hackathon winners projects" },
  { ecosystem: "Ethereum" as const, query: "ETHIndia 2024 winners finalists projects" },
  { ecosystem: "Ethereum" as const, query: "ETHIndiaVilla 2025 winners projects" },
  { ecosystem: "Ethereum" as const, query: "ETHGlobal Mumbai 2026 winners finalists projects sponsor prizes" },
  { ecosystem: "Base" as const, query: "Base Onchain Summer winners hackathon projects" },
  { ecosystem: "Base" as const, query: "Base builder hackathon winners onchain apps" },
  { ecosystem: "Monad" as const, query: "Monad Madness hackathon winners projects" },
  { ecosystem: "Monad" as const, query: "Monad Metropolis hackathon winners projects" },
  { ecosystem: "Multi-chain" as const, query: "DoraHacks web3 hackathon winners projects blockchain" },
  { ecosystem: "Multi-chain" as const, query: "Devpost web3 blockchain hackathon winners projects" },
];

export async function refreshWinnerPatterns(options: { mode?: "refresh" | "backfill" } = {}): Promise<WinnerPatternRefreshResult> {
  const mode = options.mode ?? "refresh";
  const runId = `winners-${mode}-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const warnings: string[] = [];
  const discovered = await discoverWinnerSources(warnings, mode);
  const sources = dedupeSources([...SEEDED_WINNER_SOURCES, ...discovered]).slice(0, mode === "backfill" ? 80 : 30);

  const fetched = await fetchSources(
    sources.map(
      (source): SourceSeed => ({
        id: makeId(source.url),
        title: source.title,
        url: source.url,
        kind: "hackathon",
        chains: [source.ecosystem],
        topics: ["winner-patterns", source.hackathon],
        weight: 0.9,
        discovery: source.source === "jina" ? "jina" : "seed",
      }),
    ),
  );

  const fetchedByUrl = new Map(fetched.map((source) => [normalizeUrl(source.url), source]));
  const analyzed = await analyzeWinnerSources(
    sources
      .map((source) => ({ meta: source, fetched: fetchedByUrl.get(normalizeUrl(source.url)) }))
      .filter((entry): entry is { meta: WinnerSource; fetched: NonNullable<typeof entry.fetched> } => Boolean(entry.fetched?.text)),
    warnings,
  );

  const stored = await persistWinnerPatterns(analyzed);
  const top = await listWinnerPatterns(12);

  return {
    runId,
    mode,
    discoveredSources: sources.length,
    patternsStored: stored,
    top,
    warnings,
  };
}

async function discoverWinnerSources(warnings: string[], mode: "refresh" | "backfill"): Promise<WinnerSource[]> {
  const apiKey = getRealEnv("JINA_API_KEY");
  if (!apiKey) return [];
  const found: WinnerSource[] = [];

  const queries = mode === "backfill" ? BACKFILL_SEARCH_QUERIES : SEARCH_QUERIES;
  for (const search of queries) {
    try {
      const response = await fetch(`https://s.jina.ai/?q=${encodeURIComponent(search.query)}`, {
        signal: AbortSignal.timeout(12_000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: "text/plain, text/markdown",
        },
      });
      if (!response.ok) continue;
      const text = await response.text();
      const urls = [...new Set(text.match(/https?:\/\/[^\s)\]>"']+/g) ?? [])]
        .map((url) => url.replace(/[.,;]+$/, ""))
        .filter(isUsefulWinnerUrl)
        .slice(0, mode === "backfill" ? 10 : 6);
      for (const url of urls) {
        found.push({
          ecosystem: search.ecosystem,
          hackathon: titleFromUrl(url),
          year: inferYear(`${search.query} ${url}`),
          eventDate: null,
          title: titleFromUrl(url),
          url,
          source: "jina",
        });
      }
    } catch (error) {
      warnings.push(`Winner source search failed for "${search.query}": ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  return found;
}

async function analyzeWinnerSources(
  entries: Array<{ meta: WinnerSource; fetched: { text: string; url: string; title: string } }>,
  warnings: string[],
): Promise<WinnerPattern[]> {
  const apiKey = getRealEnv("AZURE_OPENAI_API_KEY") || getRealEnv("OPENAI_API_KEY");
  const now = new Date().toISOString();
  if (!apiKey) {
    return entries.map(({ meta, fetched }) => heuristicWinnerPattern(meta, fetched.text, now));
  }

  const batches = chunk(entries, 4);
  const patterns: WinnerPattern[] = [];

  for (const batch of batches) {
    const sourcePack = batch
      .map(({ meta, fetched }, index) =>
        [
          `SOURCE ${index + 1}`,
          `ecosystem: ${meta.ecosystem}`,
          `hackathon: ${meta.hackathon}`,
          `year: ${meta.year ?? "unknown"}`,
          `eventDate: ${meta.eventDate ?? "unknown"}`,
          `url: ${meta.url}`,
          `title: ${meta.title}`,
          `text: ${fetched.text.slice(0, 3_000)}`,
        ].join("\n"),
      )
      .join("\n\n---\n\n");

    try {
      const response = await fetch(`${getOpenAiBaseUrl()}/chat/completions`, {
        method: "POST",
        signal: AbortSignal.timeout(160_000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: getOpenAiModel(),
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "Extract hackathon winner patterns. Be strict. Do not invent judges or social behavior; mark unknown if source lacks it. Return strict JSON.",
            },
            {
              role: "user",
              content: `Analyze these public sources about hackathon winners/finalists.

Extract patterns useful for predicting future hackathon winners:
- project archetypes that won/finaled
- sponsor/protocol integration behavior
- online presence signals if visible (GitHub, demo, blog, X/social, built-in-public)
- build behavior signals if visible (direct sponsor API use, clear demo, regional context, previous credibility)
- winner examples
- confidence based only on source evidence

Return JSON:
{
  "patterns": [
    {
      "ecosystem": "Ethereum | Solana | Base | Monad | Multi-chain",
      "hackathon": "name",
      "year": 2025,
      "eventDate": "ISO date or null",
      "sourceUrl": "url",
      "pattern": "short pattern",
      "projectArchetypes": ["..."],
      "sponsorSignals": ["..."],
      "onlinePresenceSignals": ["..."],
      "buildBehaviorSignals": ["..."],
      "winnerExamples": ["..."],
      "confidence": "low | medium | high"
    }
  ]
}

Sources:
${sourcePack}`,
            },
          ],
        }),
      });
      if (!response.ok) {
        warnings.push(`OpenAI winner analysis failed with HTTP ${response.status}`);
        patterns.push(...batch.map(({ meta, fetched }) => heuristicWinnerPattern(meta, fetched.text, now)));
        continue;
      }
      const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = json.choices?.[0]?.message?.content;
      if (!content) {
        patterns.push(...batch.map(({ meta, fetched }) => heuristicWinnerPattern(meta, fetched.text, now)));
        continue;
      }
      const parsed = JSON.parse(content) as { patterns?: GptWinnerPattern[] };
      for (const row of parsed.patterns ?? []) {
        const sourceMeta = batch.find(({ meta }) => normalizeUrl(meta.url) === normalizeUrl(row.sourceUrl))?.meta;
        patterns.push(normalizeWinnerPattern(row, now, sourceMeta?.eventDate ?? null));
      }
    } catch (error) {
      warnings.push(`Winner analysis failed: ${error instanceof Error ? error.message : "unknown error"}`);
      patterns.push(...batch.map(({ meta, fetched }) => heuristicWinnerPattern(meta, fetched.text, now)));
    }
  }

  return dedupePatterns(patterns);
}

function normalizeWinnerPattern(row: GptWinnerPattern, now: string, fallbackEventDate: string | null = null): WinnerPattern {
  const sourceUrl = row.sourceUrl || "unknown";
  const hackathon = row.hackathon || titleFromUrl(sourceUrl);
  return {
    id: makeId(`${row.ecosystem}:${hackathon}:${sourceUrl}:${row.pattern}`),
    ecosystem: normalizeEcosystem(row.ecosystem),
    hackathon,
    year: typeof row.year === "number" ? row.year : inferYear(`${hackathon} ${sourceUrl}`),
    eventDate: safeIsoDate(row.eventDate ?? "") ?? fallbackEventDate,
    sourceUrl,
    pattern: row.pattern || "Winner pattern not extracted",
    projectArchetypes: cleanArray(row.projectArchetypes),
    sponsorSignals: cleanArray(row.sponsorSignals),
    onlinePresenceSignals: cleanArray(row.onlinePresenceSignals),
    buildBehaviorSignals: cleanArray(row.buildBehaviorSignals),
    winnerExamples: cleanArray(row.winnerExamples),
    confidence: row.confidence === "high" || row.confidence === "medium" || row.confidence === "low" ? row.confidence : "low",
    discoveredAt: now,
    lastCheckedAt: now,
  };
}

function heuristicWinnerPattern(meta: WinnerSource, text: string, now: string): WinnerPattern {
  const lower = text.toLowerCase();
  const archetypes = [
    lower.includes("agent") || lower.includes("ai") ? "AI/agent project" : "",
    lower.includes("cross-chain") || lower.includes("bridge") || lower.includes("swap") ? "cross-chain/swap integration" : "",
    lower.includes("privacy") || lower.includes("stealth") ? "privacy/security project" : "",
    lower.includes("payment") || lower.includes("checkout") ? "payments/checkout app" : "",
    lower.includes("github") || lower.includes("source code") ? "source-visible project" : "",
  ].filter(Boolean);
  return {
    id: makeId(`${meta.ecosystem}:${meta.hackathon}:${meta.url}`),
    ecosystem: meta.ecosystem,
    hackathon: meta.hackathon,
    year: meta.year,
    eventDate: meta.eventDate,
    sourceUrl: meta.url,
    pattern: archetypes.length ? `${archetypes.join(", ")} appeared in winner/finalist source.` : "Winner/finalist source collected; detailed pattern requires richer source text.",
    projectArchetypes: archetypes,
    sponsorSignals: extractMentions(lower, ["1inch", "worldcoin", "polygon", "uniswap", "coinbase", "base", "solana", "monad", "circle", "chainlink"]),
    onlinePresenceSignals: extractMentions(lower, ["github", "source code", "demo", "blog", "x.com", "twitter", "video"]),
    buildBehaviorSignals: extractMentions(lower, ["direct integration", "api", "sdk", "demo", "open-source", "track", "bounty"]),
    winnerExamples: [],
    confidence: archetypes.length ? "medium" : "low",
    discoveredAt: now,
    lastCheckedAt: now,
  };
}

function cleanArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim()).slice(0, 12);
}

function extractMentions(text: string, terms: string[]): string[] {
  return terms.filter((term) => text.includes(term.toLowerCase())).map((term) => `mentions ${term}`);
}

function normalizeEcosystem(value: string): WinnerPattern["ecosystem"] {
  return value === "Ethereum" || value === "Solana" || value === "Base" || value === "Monad" || value === "Multi-chain" ? value : "Multi-chain";
}

function isUsefulWinnerUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const full = `${host} ${parsed.pathname}`.toLowerCase();
    if (/\.(png|jpg|jpeg|gif|webp|svg|ico|css|js|woff|woff2)$/i.test(parsed.pathname)) return false;
    if (host.includes("google.") || host.includes("youtube.com/shorts")) return false;
    return /winner|finalist|showcase|hackathon|ethglobal|superteam|colosseum|dorahacks|devpost|encode|blog|youtube/i.test(full);
  } catch {
    return false;
  }
}

function dedupeSources(sources: WinnerSource[]): WinnerSource[] {
  const seen = new Set<string>();
  const deduped: WinnerSource[] = [];
  for (const source of sources) {
    const key = normalizeUrl(source.url);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(source);
  }
  return deduped;
}

function dedupePatterns(patterns: WinnerPattern[]): WinnerPattern[] {
  const seen = new Set<string>();
  const deduped: WinnerPattern[] = [];
  for (const pattern of patterns) {
    if (seen.has(pattern.id)) continue;
    seen.add(pattern.id);
    deduped.push(pattern);
  }
  return deduped;
}

function titleFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const slug = parsed.pathname.split("/").filter(Boolean).pop() || parsed.hostname;
    return slug.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()).slice(0, 80);
  } catch {
    return "Unknown Hackathon";
  }
}

function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return url;
  }
}

function inferYear(text: string): number | null {
  const match = text.match(/20\d{2}/);
  return match ? Number(match[0]) : null;
}

function safeIsoDate(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function makeId(input: string): string {
  return createHash("sha256").update(input).digest("hex").slice(0, 32);
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) chunks.push(items.slice(index, index + size));
  return chunks;
}
