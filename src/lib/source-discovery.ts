import type { RadarRequest, SourceSeed } from "./types";
import { getRealEnv } from "./env";

const JINA_SEARCH_URL = "https://s.jina.ai/";

export function isJinaEnabled(): boolean {
  return process.env.ENABLE_JINA_SEARCH !== "false" && Boolean(getRealEnv("JINA_API_KEY"));
}

export async function discoverJinaSources(request: RadarRequest, existing: SourceSeed[], limit: number): Promise<SourceSeed[]> {
  if (!isJinaEnabled() || limit <= 0) return [];

  const queries = buildQueries(request).slice(0, 4);
  const existingUrls = new Set(existing.map((source) => normalizeUrl(source.url)));
  const discovered: SourceSeed[] = [];

  for (const query of queries) {
    if (discovered.length >= limit) break;
    const urls = await searchJina(query);
    for (const url of urls) {
      if (discovered.length >= limit) break;
      const normalized = normalizeUrl(url);
      if (!normalized || existingUrls.has(normalized)) continue;
      existingUrls.add(normalized);
      discovered.push({
        id: `jina-${discovered.length + 1}`,
        title: `Jina result: ${new URL(url).hostname}`,
        url,
        kind: "custom",
        chains: request.focusChains.length ? request.focusChains : ["web3"],
        topics: ["jina-search", "web3-problem-discovery"],
        weight: 0.68,
        discovery: "jina",
      });
    }
  }

  return discovered;
}

function buildQueries(request: RadarRequest): string[] {
  const chains = request.focusChains.length ? request.focusChains : ["web3"];
  const context = request.hackathonContext.slice(0, 160);
  const queries = new Set<string>();

  for (const chain of chains.slice(0, 5)) {
    queries.add(`${chain} blockchain developer pain points blog 2026`);
    queries.add(`${chain} hackathon winners sponsor bounty project ideas 2026`);
    queries.add(`${chain} ecosystem problems builders complain about`);
  }

  if (context) {
    queries.add(`${context} sponsor tracks hackathon winners web3`);
  }

  queries.add("web3 hackathon winners why they won sponsor bounty patterns");
  queries.add("crypto developer tooling pain points wallet onboarding stablecoin agents");

  return [...queries];
}

async function searchJina(query: string): Promise<string[]> {
  try {
    const response = await fetch(`${JINA_SEARCH_URL}?q=${encodeURIComponent(query)}`, {
      signal: AbortSignal.timeout(10_000),
      headers: {
        ...(getRealEnv("JINA_API_KEY") ? { Authorization: `Bearer ${getRealEnv("JINA_API_KEY")}` } : {}),
        Accept: "text/plain, text/markdown, application/json",
        "User-Agent": "JudgeSwarmRadar/0.2 (+local research agent)",
      },
    });
    if (!response.ok) return [];
    const text = await response.text();
    return extractUrls(text).filter(isUsefulResearchUrl).slice(0, 5);
  } catch {
    return [];
  }
}

function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s)\]>"']+/g) ?? [];
  return [...new Set(matches.map((url) => url.replace(/[.,;]+$/, "")))];
}

function isUsefulResearchUrl(url: string): boolean {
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

function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}
