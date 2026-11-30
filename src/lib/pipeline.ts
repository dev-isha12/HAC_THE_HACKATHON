import { fetchSources } from "./fetch-sources";
import { hasDatabaseUrl } from "./database";
import { rankIdeasWithJev } from "./jev";
import { persistRadarResult } from "./memory";
import { synthesizeWithOpenAI, getOpenAiModel } from "./openai";
import { discoverJinaSources, isJinaEnabled } from "./source-discovery";
import { selectSources } from "./source-registry";
import type { RadarRequest, RadarResult, SourceSeed } from "./types";
import { getJevModel } from "./jev";

export async function runRadar(rawRequest: Partial<RadarRequest>): Promise<RadarResult> {
  const createdAt = new Date().toISOString();
  const runId = `run-${createdAt.replace(/[:.]/g, "-")}`;
  const request = normalizeRequest(rawRequest);
  const warnings: string[] = [];

  if (!process.env.AZURE_OPENAI_API_KEY && !process.env.OPENAI_API_KEY) {
    warnings.push("AZURE_OPENAI_API_KEY or OPENAI_API_KEY is missing. Idea generation will use placeholders, not real synthesis.");
  }
  if (!process.env.TYPESAFE_API_KEY) {
    warnings.push("TYPESAFE_API_KEY is missing. JEV scoring will use local heuristics, not calibrated TypeSafe decisions.");
  }

  const curatedLimit = Math.max(4, Math.ceil(request.maxSources * 0.65));
  const curatedSeeds = selectSources(request.focusChains, request.customSources, curatedLimit);
  const discoveredSeeds = await discoverJinaSources(request, curatedSeeds, request.maxSources - curatedSeeds.length);
  const seeds = dedupeSources([...curatedSeeds, ...discoveredSeeds]).slice(0, request.maxSources);
  if (isJinaEnabled() && discoveredSeeds.length === 0) {
    warnings.push("Jina search found no extra sources this run. Seeded and custom sources were still used.");
  }
  const sources = await fetchSources(seeds);
  const readableCount = sources.filter((source) => source.ok && source.text.length > 400).length;
  if (readableCount < 3) warnings.push("Fewer than 3 sources were readable. Add custom URLs or retry with MCP/search later.");

  const synthesis = await synthesizeWithOpenAI(request, sources);
  const ideas = await rankIdeasWithJev(synthesis.ideas);
  const recommended = ideas.find((idea) => idea.verdict === "build") ?? ideas[0] ?? null;

  const result: RadarResult = {
    runId,
    createdAt,
    model: {
      openai: getOpenAiModel(),
      jev: getJevModel(),
    },
    environment: {
      hasOpenAiKey: Boolean(process.env.AZURE_OPENAI_API_KEY || process.env.OPENAI_API_KEY),
      hasTypesafeKey: Boolean(process.env.TYPESAFE_API_KEY),
      hasDatabaseUrl: hasDatabaseUrl(),
      jinaEnabled: isJinaEnabled(),
    },
    inputs: request,
    sources,
    problems: synthesis.problems,
    ideas,
    recommendedIdeaId: recommended?.id ?? null,
    brutalSummary: synthesis.brutalSummary,
    warnings,
  };

  result.warnings.push(...(await persistRadarResult(result)));
  return result;
}

function normalizeRequest(raw: Partial<RadarRequest>): RadarRequest {
  return {
    builderProfile: normalizeText(raw.builderProfile, "Solo builder. Strong at Next.js, AI agents, and Web3 prototypes."),
    hackathonContext: normalizeText(raw.hackathonContext, "Find active online Web3 hackathon ideas with strong sponsor or ecosystem fit."),
    focusChains: normalizeStringArray(raw.focusChains).slice(0, 8),
    customSources: normalizeStringArray(raw.customSources).filter(isLikelyUrl).slice(0, 8),
    maxSources: clampInteger(raw.maxSources, 6, 16, 10),
  };
}

function normalizeText(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 2_000) : fallback;
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
}

function isLikelyUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function clampInteger(value: unknown, min: number, max: number, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, Math.round(number)));
}

function dedupeSources(sources: SourceSeed[]): SourceSeed[] {
  const seen = new Set<string>();
  const deduped: SourceSeed[] = [];
  for (const source of sources) {
    const key = normalizeUrl(source.url) || source.url;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(source);
  }
  return deduped;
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
