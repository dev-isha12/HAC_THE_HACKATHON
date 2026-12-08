import { fetchSources, isJinaReaderEnabled } from "./fetch-sources";
import { getRadarMemoryContext, hasDatabaseUrl } from "./database";
import { hasRealEnv } from "./env";
import { getJudgeModel, hasDecisionJudgeKey, rankIdeasWithJev } from "./jev";
import { persistRadarResult } from "./memory";
import { synthesizeWithOpenAI, getOpenAiModel } from "./openai";
import { discoverJinaSources, isJinaEnabled } from "./source-discovery";
import { selectSources } from "./source-registry";
import { inferStrategyProfile, isStrategyProfile } from "./strategy-profiles";
import type { RadarRequest, RadarResult, SourceSeed } from "./types";

export async function runRadar(rawRequest: Partial<RadarRequest>): Promise<RadarResult> {
  const createdAt = new Date().toISOString();
  const runId = `run-${createdAt.replace(/[:.]/g, "-")}`;
  const request = normalizeRequest(rawRequest);
  const warnings: string[] = [];
  const hasJudgeKey = hasDecisionJudgeKey();

  if (!hasRealEnv("AZURE_OPENAI_API_KEY") && !hasRealEnv("OPENAI_API_KEY")) {
    warnings.push("AZURE_OPENAI_API_KEY or OPENAI_API_KEY is missing. Idea generation will use placeholders, not real synthesis.");
  }
  if (process.env.ENABLE_JINA_SEARCH !== "false" && !hasRealEnv("JINA_API_KEY")) {
    warnings.push("Jina Search requires JINA_API_KEY now, so search expansion was skipped. Jina Reader fallback still works.");
  }

  const curatedLimit = Math.max(5, Math.ceil(request.maxSources * 0.5));
  const curatedSeeds = selectSources(request.focusChains, request.customSources, curatedLimit);
  const discoveredSeeds = await discoverJinaSources(request, curatedSeeds, request.maxSources - curatedSeeds.length);
  const seeds = dedupeSources([...curatedSeeds, ...discoveredSeeds]).slice(0, request.maxSources);
  if (isJinaEnabled() && discoveredSeeds.length === 0) {
    warnings.push("Jina search found no extra sources this run. Seeded and custom sources were still used.");
  }
  const sources = await fetchSources(seeds);
  const readableCount = sources.filter((source) => isReadableSourceText(source.text)).length;
  if (readableCount < 3) warnings.push("Fewer than 3 sources were readable. Add custom URLs or retry with MCP/search later.");

  const memory = await getRadarMemoryContext(request.focusChains);
  const synthesis = await synthesizeWithOpenAI(request, sources, memory);
  const ideas = await rankIdeasWithJev(synthesis.ideas);
  const recommended = ideas.find((idea) => idea.verdict === "build") ?? ideas[0] ?? null;

  const result: RadarResult = {
    runId,
    createdAt,
    model: {
      openai: getOpenAiModel(),
      jev: getJudgeModel(),
    },
    environment: {
      hasOpenAiKey: hasRealEnv("AZURE_OPENAI_API_KEY") || hasRealEnv("OPENAI_API_KEY"),
      hasDecisionJudgeKey: hasJudgeKey,
      hasDatabaseUrl: hasDatabaseUrl(),
      jinaEnabled: isJinaEnabled() || isJinaReaderEnabled(),
      judgeMode: hasJudgeKey ? "gemini" : "local",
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
  const focusChains = normalizeStringArray(raw.focusChains).slice(0, 8);
  return {
    builderProfile: normalizeText(raw.builderProfile, "Solo builder. Strong at Next.js, AI agents, and Web3 prototypes."),
    hackathonContext: normalizeText(raw.hackathonContext, "Find active online Web3 hackathon ideas with strong sponsor or ecosystem fit."),
    focusChains: focusChains.length ? focusChains : ["Ethereum"],
    customSources: normalizeStringArray(raw.customSources).filter(isLikelyUrl).slice(0, 8),
    maxSources: clampInteger(raw.maxSources, 8, 30, 18),
    strategyProfile: isStrategyProfile(raw.strategyProfile)
      ? raw.strategyProfile
      : inferStrategyProfile(focusChains.length ? focusChains : ["Ethereum"]),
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

function isReadableSourceText(text: string): boolean {
  if (text.length < 900) return false;
  if (/just a moment|security checkpoint|access denied|enable javascript|too many requests/i.test(text.slice(0, 1_200))) return false;
  return true;
}
