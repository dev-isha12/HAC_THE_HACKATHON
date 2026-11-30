import { fetchSources } from "./fetch-sources";
import { rankIdeasWithJev } from "./jev";
import { persistRadarResult } from "./memory";
import { synthesizeWithOpenAI, getOpenAiModel } from "./openai";
import { selectSources } from "./source-registry";
import type { RadarRequest, RadarResult } from "./types";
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

  const seeds = selectSources(request.focusChains, request.customSources, request.maxSources);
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
    },
    inputs: request,
    sources,
    problems: synthesis.problems,
    ideas,
    recommendedIdeaId: recommended?.id ?? null,
    brutalSummary: synthesis.brutalSummary,
    warnings,
  };

  await persistRadarResult(result);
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
