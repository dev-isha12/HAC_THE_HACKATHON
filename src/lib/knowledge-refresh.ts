import { createHash } from "node:crypto";
import { fetchSources } from "./fetch-sources";
import { getRealEnv } from "./env";
import { persistKnowledgeItems } from "./database";
import { getConfiguredChains } from "./knowledge-sources";
import { getOpenAiBaseUrl, getOpenAiModel } from "./openai";
import type { FetchedSource, KnowledgeCandidate, KnowledgeItem, KnowledgeRefreshResult, SourceSeed } from "./types";

type RefreshOptions = {
  mode: "weekly" | "backfill";
  chains?: string[];
};

type GptKnowledgeRow = {
  url: string;
  summary: string;
  problemSignals: string[];
  opportunitySignals: string[];
  importanceScore: number;
};

export async function refreshKnowledge(options: RefreshOptions): Promise<KnowledgeRefreshResult> {
  const runId = `knowledge-${options.mode}-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const warnings: string[] = [];
  const configs = getConfiguredChains(options.chains);
  const since = getSinceDate(options.mode);

  const candidates = await discoverKnowledgeCandidates(configs, since, options.mode, warnings);
  const maxCandidates = options.mode === "backfill" ? 120 : 40;
  const selected = candidates.slice(0, maxCandidates);

  const seeds: SourceSeed[] = selected.map((candidate) => ({
    id: candidate.id,
    title: candidate.title,
    url: candidate.url,
    kind: candidate.sourceType === "forum" ? "forum" : candidate.sourceType === "hackathon" ? "hackathon" : "protocol_blog",
    chains: [candidate.chain],
    topics: ["knowledge-refresh", candidate.sourceType],
    weight: 0.75,
    discovery: candidate.sourceType === "search" ? "jina" : "seed",
  }));

  const fetched = await fetchSources(seeds);
  const candidateById = new Map(selected.map((candidate) => [candidate.id, candidate]));
  const knowledgeItems = await analyzeFetchedKnowledge(
    fetched
      .map((source) => ({ source, candidate: candidateById.get(source.id) }))
      .filter((entry): entry is { source: FetchedSource; candidate: KnowledgeCandidate } => Boolean(entry.candidate)),
    warnings,
  );

  const stored = await persistKnowledgeItems(knowledgeItems);

  return {
    runId,
    mode: options.mode,
    chains: configs.map((config) => config.chain),
    discovered: candidates.length,
    fetched: fetched.filter((source) => source.text.length > 600).length,
    stored,
    skipped: Math.max(0, candidates.length - selected.length),
    warnings,
  };
}

async function discoverKnowledgeCandidates(
  configs: ReturnType<typeof getConfiguredChains>,
  since: Date,
  mode: "weekly" | "backfill",
  warnings: string[],
): Promise<KnowledgeCandidate[]> {
  const all: KnowledgeCandidate[] = [];

  for (const config of configs) {
    for (const feed of config.rss) {
      const feedItems = await readRssFeed(config.chain, feed.name, feed.url, since, warnings);
      all.push(...feedItems);
    }

    for (const page of config.pages) {
      all.push({
        id: makeKnowledgeId(page.url, config.chain),
        chain: config.chain,
        sourceName: page.name,
        sourceType: page.name.toLowerCase().includes("hackathon") || page.name.toLowerCase().includes("earn") ? "hackathon" : "blog",
        title: page.name,
        url: page.url,
        publishedAt: null,
      });
    }

    if (getRealEnv("JINA_API_KEY")) {
      const queries = config.searchQueries.slice(0, mode === "backfill" ? 4 : 2);
      for (const query of queries) {
        const urls = await searchJina(query, warnings);
        for (const url of urls.slice(0, mode === "backfill" ? 6 : 3)) {
          all.push({
            id: makeKnowledgeId(url, config.chain),
            chain: config.chain,
            sourceName: "Jina Search",
            sourceType: "search",
            title: `Search result: ${safeHostname(url)}`,
            url,
            publishedAt: null,
          });
        }
      }
    }

    const hnItems = await searchHackerNews(config.chain, config.searchQueries.slice(0, mode === "backfill" ? 4 : 2), since, warnings);
    all.push(...hnItems);

    const githubItems = await searchGitHub(config.chain, config.searchQueries.slice(0, mode === "backfill" ? 3 : 1), warnings);
    all.push(...githubItems);

    const arxivItems = await searchArxiv(config.chain, arxivQueriesForChain(config.chain).slice(0, mode === "backfill" ? 3 : 1), since, warnings);
    all.push(...arxivItems);
  }

  return dedupeCandidates(all).sort((a, b) => {
    const aTime = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const bTime = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return bTime - aTime;
  });
}

async function searchHackerNews(
  chain: string,
  queries: string[],
  since: Date,
  warnings: string[],
): Promise<KnowledgeCandidate[]> {
  const candidates: KnowledgeCandidate[] = [];
  const sinceSeconds = Math.floor(since.getTime() / 1000);

  for (const query of queries) {
    try {
      const params = new URLSearchParams({
        query,
        tags: "story",
        numericFilters: `created_at_i>${sinceSeconds},points>2`,
        hitsPerPage: "8",
      });
      const response = await fetch(`https://hn.algolia.com/api/v1/search_by_date?${params.toString()}`, {
        signal: AbortSignal.timeout(12_000),
        headers: {
          Accept: "application/json",
          "User-Agent": "JudgeSwarmRadar/0.3 (+HN public API)",
        },
      });
      if (!response.ok) {
        warnings.push(`HN search failed for "${query}" with HTTP ${response.status}`);
        continue;
      }
      const json = (await response.json()) as {
        hits?: Array<{
          title?: string;
          url?: string;
          objectID?: string;
          created_at?: string;
        }>;
      };
      for (const hit of json.hits ?? []) {
        const url = hit.url || (hit.objectID ? `https://news.ycombinator.com/item?id=${hit.objectID}` : "");
        if (!url) continue;
        candidates.push({
          id: makeKnowledgeId(url, chain),
          chain,
          sourceName: "Hacker News",
          sourceType: "forum",
          title: hit.title || `HN result for ${query}`,
          url,
          publishedAt: safeIsoDate(hit.created_at ?? ""),
        });
      }
    } catch (error) {
      warnings.push(`HN search failed for "${query}": ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  return candidates;
}

async function searchGitHub(chain: string, queries: string[], warnings: string[]): Promise<KnowledgeCandidate[]> {
  const candidates: KnowledgeCandidate[] = [];
  const token = getRealEnv("GITHUB_TOKEN");

  for (const query of queries) {
    try {
      const q = `${query} in:name,description,readme archived:false`;
      const params = new URLSearchParams({
        q,
        sort: "updated",
        order: "desc",
        per_page: "8",
      });
      const response = await fetch(`https://api.github.com/search/repositories?${params.toString()}`, {
        signal: AbortSignal.timeout(12_000),
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "JudgeSwarmRadar/0.3 (+GitHub public search)",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!response.ok) {
        warnings.push(`GitHub search failed for "${query}" with HTTP ${response.status}`);
        continue;
      }
      const json = (await response.json()) as {
        items?: Array<{
          full_name?: string;
          html_url?: string;
          description?: string;
          updated_at?: string;
          stargazers_count?: number;
        }>;
      };
      for (const repo of json.items ?? []) {
        if (!repo.html_url) continue;
        candidates.push({
          id: makeKnowledgeId(repo.html_url, chain),
          chain,
          sourceName: "GitHub Search",
          sourceType: "search",
          title: repo.full_name || repo.html_url,
          url: repo.html_url,
          publishedAt: safeIsoDate(repo.updated_at ?? ""),
        });
      }
    } catch (error) {
      warnings.push(`GitHub search failed for "${query}": ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  return candidates;
}

async function searchArxiv(chain: string, queries: string[], since: Date, warnings: string[]): Promise<KnowledgeCandidate[]> {
  const candidates: KnowledgeCandidate[] = [];
  if (!queries.length) return candidates;

  for (const query of queries) {
    try {
      const params = new URLSearchParams({
        search_query: query,
        sortBy: "submittedDate",
        sortOrder: "descending",
        max_results: "8",
      });
      const response = await fetch(`https://export.arxiv.org/api/query?${params.toString()}`, {
        signal: AbortSignal.timeout(15_000),
        headers: {
          Accept: "application/atom+xml, application/xml, text/xml",
          "User-Agent": "JudgeSwarmRadar/0.3 (+arXiv public API; contact local)",
        },
      });
      if (!response.ok) {
        warnings.push(`arXiv search failed for "${query}" with HTTP ${response.status}`);
        continue;
      }
      const xml = await response.text();
      const entries = parseFeedItems(xml).filter((item) => !item.publishedAt || new Date(item.publishedAt) >= since);
      for (const entry of entries) {
        candidates.push({
          id: makeKnowledgeId(entry.url, chain),
          chain,
          sourceName: "arXiv",
          sourceType: "rss",
          title: entry.title || `arXiv result for ${query}`,
          url: entry.url,
          publishedAt: entry.publishedAt,
        });
      }
    } catch (error) {
      warnings.push(`arXiv search failed for "${query}": ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  return candidates;
}

function arxivQueriesForChain(chain: string): string[] {
  if (chain === "Ethereum") {
    return [
      'all:"zero knowledge" AND all:blockchain',
      'all:"smart contract" AND all:verification',
      'all:"post quantum" AND all:blockchain',
    ];
  }
  if (chain === "Solana") {
    return [
      'all:"blockchain" AND all:"parallel execution"',
      'all:"smart contract" AND all:performance',
    ];
  }
  if (chain === "Monad") {
    return [
      'all:"parallel execution" AND all:blockchain',
      'all:"EVM" AND all:performance',
    ];
  }
  return ['all:"blockchain" AND all:"user experience"'];
}

async function readRssFeed(
  chain: string,
  sourceName: string,
  url: string,
  since: Date,
  warnings: string[],
): Promise<KnowledgeCandidate[]> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(15_000),
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, text/plain",
        "User-Agent": "JudgeSwarmRadar/0.3 (+knowledge refresh)",
      },
    });
    if (!response.ok) {
      warnings.push(`${sourceName} feed failed with HTTP ${response.status}`);
      return [];
    }
    const xml = await response.text();
    return parseFeedItems(xml)
      .filter((item) => !item.publishedAt || new Date(item.publishedAt) >= since)
      .map((item) => ({
        id: makeKnowledgeId(item.url, chain),
        chain,
        sourceName,
        sourceType: "rss",
        title: item.title || sourceName,
        url: item.url,
        publishedAt: item.publishedAt,
      }));
  } catch (error) {
    warnings.push(`${sourceName} feed failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return [];
  }
}

function parseFeedItems(xml: string): Array<{ title: string; url: string; publishedAt: string | null }> {
  const itemBlocks = [...xml.matchAll(/<item[\s\S]*?<\/item>/gi)].map((match) => match[0]);
  const entryBlocks = [...xml.matchAll(/<entry[\s\S]*?<\/entry>/gi)].map((match) => match[0]);
  const blocks = itemBlocks.length ? itemBlocks : entryBlocks;

  return blocks
    .map((block) => {
      const title = decodeXml(matchTag(block, "title"));
      const guidLink = decodeXml(matchTag(block, "guid"));
      const linkTag = decodeXml(matchTag(block, "link"));
      const href = block.match(/<link[^>]+href=["']([^"']+)["']/i)?.[1] ?? "";
      const url = linkTag.startsWith("http") ? linkTag : href || guidLink;
      const date = decodeXml(matchTag(block, "pubDate") || matchTag(block, "published") || matchTag(block, "updated"));
      return {
        title,
        url,
        publishedAt: safeIsoDate(date),
      };
    })
    .filter((item) => item.url.startsWith("http"));
}

function safeIsoDate(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

async function searchJina(query: string, warnings: string[]): Promise<string[]> {
  const apiKey = getRealEnv("JINA_API_KEY");
  if (!apiKey) return [];
  try {
    const response = await fetch(`https://s.jina.ai/?q=${encodeURIComponent(query)}`, {
      signal: AbortSignal.timeout(12_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "text/plain, text/markdown",
      },
    });
    if (!response.ok) {
      warnings.push(`Jina search failed for "${query}" with HTTP ${response.status}`);
      return [];
    }
    const text = await response.text();
    return [...new Set(text.match(/https?:\/\/[^\s)\]>"']+/g) ?? [])]
      .map((url) => url.replace(/[.,;]+$/, ""))
      .filter(isUsefulKnowledgeUrl);
  } catch (error) {
    warnings.push(`Jina search failed for "${query}": ${error instanceof Error ? error.message : "unknown error"}`);
    return [];
  }
}

async function analyzeFetchedKnowledge(
  entries: Array<{ source: FetchedSource; candidate: KnowledgeCandidate }>,
  warnings: string[],
): Promise<KnowledgeItem[]> {
  const readable = entries.filter(({ source }) => source.text.length > 600 && !isBlockedText(source.text));
  if (!readable.length) return [];

  const now = new Date().toISOString();
  const batches = chunk(readable, 6);
  const items: KnowledgeItem[] = [];

  for (const batch of batches) {
    const analyzed = await analyzeBatchWithOpenAI(batch, warnings);
    for (const { source, candidate } of batch) {
      const gpt = analyzed.find((row) => normalizeUrl(row.url) === normalizeUrl(candidate.url));
      const fallback = heuristicKnowledge(candidate, source);
      items.push({
        ...candidate,
        discoveredAt: now,
        lastCheckedAt: now,
        summary: gpt?.summary || fallback.summary,
        problemSignals: gpt?.problemSignals?.length ? gpt.problemSignals : fallback.problemSignals,
        opportunitySignals: gpt?.opportunitySignals?.length ? gpt.opportunitySignals : fallback.opportunitySignals,
        importanceScore: clampScore(gpt?.importanceScore ?? fallback.importanceScore),
        rawText: source.text.slice(0, 12_000),
      });
    }
  }

  return items.filter((item) => item.importanceScore >= 35);
}

async function analyzeBatchWithOpenAI(
  batch: Array<{ source: FetchedSource; candidate: KnowledgeCandidate }>,
  warnings: string[],
): Promise<GptKnowledgeRow[]> {
  const apiKey = getRealEnv("AZURE_OPENAI_API_KEY") || getRealEnv("OPENAI_API_KEY");
  if (!apiKey) return [];

  const payload = batch
    .map(({ source, candidate }, index) =>
      [
        `ARTICLE ${index + 1}`,
        `chain: ${candidate.chain}`,
        `title: ${candidate.title}`,
        `url: ${candidate.url}`,
        `publishedAt: ${candidate.publishedAt ?? "unknown"}`,
        `text: ${source.text.slice(0, 1_800)}`,
      ].join("\n"),
    )
    .join("\n\n---\n\n");

  try {
    const response = await fetch(`${getOpenAiBaseUrl()}/chat/completions`, {
      method: "POST",
      signal: AbortSignal.timeout(120_000),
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
              "You extract compact Web3 ecosystem intelligence for a hackathon strategy memory DB. Be selective and skeptical. Return strict JSON only.",
          },
          {
            role: "user",
            content: `Analyze these articles. Keep only important information useful for hackathon idea selection.

Return JSON:
{
  "items": [
    {
      "url": "same URL",
      "summary": "2 sentence max summary",
      "problemSignals": ["specific chain/user/developer problem"],
      "opportunitySignals": ["hackathon opportunity or sponsor angle"],
      "importanceScore": 0-100
    }
  ]
}

Scoring:
- 80-100: official roadmap, major ecosystem shift, strong repeated pain, new primitive
- 55-79: useful but narrower opportunity
- 35-54: maybe useful context
- under 35: noise or marketing fluff

Articles:
${payload}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      warnings.push(`OpenAI knowledge analysis failed with HTTP ${response.status}`);
      return [];
    }
    const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = json.choices?.[0]?.message?.content;
    if (!content) return [];
    const parsed = JSON.parse(content) as { items?: GptKnowledgeRow[] };
    return Array.isArray(parsed.items) ? parsed.items : [];
  } catch (error) {
    warnings.push(`OpenAI knowledge analysis failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return [];
  }
}

function heuristicKnowledge(candidate: KnowledgeCandidate, source: FetchedSource): Pick<KnowledgeItem, "summary" | "problemSignals" | "opportunitySignals" | "importanceScore"> {
  const text = source.text.replace(/\s+/g, " ").slice(0, 900);
  const lower = `${candidate.title} ${text}`.toLowerCase();
  const problemSignals = extractSignals(lower, [
    "debug",
    "error",
    "wallet",
    "onboarding",
    "latency",
    "fees",
    "security",
    "liquidity",
    "fragmentation",
    "developer",
    "user experience",
    "compliance",
    "stablecoin",
    "agent",
  ]);
  const opportunitySignals = extractSignals(lower, ["hackathon", "bounty", "grant", "sdk", "api", "launch", "developer", "tooling", "consumer"]);
  const importanceScore = Math.min(85, 35 + problemSignals.length * 8 + opportunitySignals.length * 5 + (candidate.sourceType === "rss" ? 12 : 0));
  return {
    summary: text || candidate.title,
    problemSignals: problemSignals.length ? problemSignals : ["No strong problem signal extracted heuristically"],
    opportunitySignals: opportunitySignals.length ? opportunitySignals : ["Needs model analysis to identify opportunity"],
    importanceScore,
  };
}

function extractSignals(text: string, keywords: string[]): string[] {
  return keywords.filter((keyword) => text.includes(keyword)).map((keyword) => `Mentions ${keyword}`);
}

function getSinceDate(mode: "weekly" | "backfill"): Date {
  const days = mode === "backfill" ? 365 : 14;
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function makeKnowledgeId(url: string, chain: string): string {
  return createHash("sha256").update(`${chain}:${normalizeUrl(url)}`).digest("hex").slice(0, 32);
}

function matchTag(block: string, tag: string): string {
  return block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"))?.[1]?.trim() ?? "";
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function dedupeCandidates(candidates: KnowledgeCandidate[]): KnowledgeCandidate[] {
  const seen = new Set<string>();
  const deduped: KnowledgeCandidate[] = [];
  for (const candidate of candidates) {
    const key = `${candidate.chain}:${normalizeUrl(candidate.url)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(candidate);
  }
  return deduped;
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

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}

function isUsefulKnowledgeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host.includes("google.") || host.includes("bing.") || host.includes("youtube.com")) return false;
    if (url.includes("/login") || url.includes("/signin")) return false;
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isBlockedText(text: string): boolean {
  return /just a moment|security checkpoint|access denied|too many requests|enable javascript/i.test(text.slice(0, 1_200));
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) chunks.push(items.slice(index, index + size));
  return chunks;
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 35;
  return Math.max(0, Math.min(100, Math.round(value)));
}
