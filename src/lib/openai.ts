import type { ChainProblem, FetchedSource, IdeaCard, RadarMemoryContext, RadarRequest } from "./types";
import { getRealEnv } from "./env";
import { buildIdeaPlan, formatIdeaPlan } from "./idea-planner";
import { formatPredictionLessons } from "./prediction-lessons";
import { STRATEGY_PROFILE_COPY } from "./strategy-profiles";

type OpenAiSynthesis = {
  problems: ChainProblem[];
  ideas: IdeaCard[];
  brutalSummary: string;
};

const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_AZURE_OPENAI_BASE_URL = "https://neatlogs-projects.openai.azure.com/openai/v1";

export function getOpenAiModel(): string {
  return getRealEnv("AZURE_OPENAI_MODEL") || getRealEnv("OPENAI_MODEL") || "gpt-5.5";
}

export function getOpenAiBaseUrl(): string {
  const baseUrl =
    getRealEnv("AZURE_OPENAI_BASE_URL") ||
    getRealEnv("OPENAI_BASE_URL") ||
    (getRealEnv("AZURE_OPENAI_API_KEY") ? DEFAULT_AZURE_OPENAI_BASE_URL : DEFAULT_OPENAI_BASE_URL);

  return baseUrl.replace(/\/$/, "");
}

function getOpenAiApiKey(): string | undefined {
  return getRealEnv("AZURE_OPENAI_API_KEY") || getRealEnv("OPENAI_API_KEY");
}

export async function synthesizeWithOpenAI(
  request: RadarRequest,
  sources: FetchedSource[],
  memory: RadarMemoryContext,
): Promise<OpenAiSynthesis> {
  const apiKey = getOpenAiApiKey();
  if (!apiKey) return fallbackSynthesis(request, sources);

  const sourcePack = sources
    .map((source, index) => {
      const status = source.ok ? "OK" : `FAILED: ${source.error ?? "unknown"}`;
      return [
        `SOURCE ${index + 1}: ${source.title}`,
        `URL: ${source.url}`,
        `TYPE: ${source.kind}`,
        `CHAINS: ${source.chains.join(", ")}`,
        `STATUS: ${status}`,
        `TEXT: ${source.text.slice(0, 1_600) || "No readable text."}`,
      ].join("\n");
    })
    .join("\n\n---\n\n");

  const response = await fetch(`${getOpenAiBaseUrl()}/chat/completions`, {
    method: "POST",
    signal: AbortSignal.timeout(180_000),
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
          content: [
            "You are JudgeSwarm Radar, a non-agreeable Web3 hackathon intelligence analyst.",
            "Your job is to find evidence-backed hackathon ideas and attack weak reasoning.",
            "Do not be motivational. Do not flatter. Kill generic ideas.",
            "Return only strict JSON matching the requested shape.",
          ].join(" "),
        },
        {
          role: "user",
          content: buildSynthesisPrompt(request, sourcePack, memory),
        },
      ],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenAI request failed: ${response.status} ${error.slice(0, 300)}`);
  }

  const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned no content");

  const parsed = parseJsonObject(content);
  return normalizeSynthesis(parsed, request, sources);
}

function buildSynthesisPrompt(request: RadarRequest, sourcePack: string, memory: RadarMemoryContext): string {
  const memoryPack = formatMemoryContext(memory);
  const ideaPlan = formatIdeaPlan(buildIdeaPlan(memory, request.focusChains));
  return `
Builder profile:
${request.builderProfile || "Unknown builder. Assume strong solo builder who can move fast."}

Hackathon context:
${request.hackathonContext || "No specific hackathon supplied. Focus on active online Web3 hackathons and sponsor-friendly ideas."}

Focus chains:
${request.focusChains.join(", ") || "Any Web3 chain"}

Strategy profile:
${STRATEGY_PROFILE_COPY[request.strategyProfile]}

Research sources:
${sourcePack}

Memory from previous JudgeSwarm runs:
${memoryPack}

${ideaPlan}

${formatPredictionLessons()}

Task:
1. Extract real chain/ecosystem problems from the sources.
2. Generate exactly 3 serious hackathon ideas using the Problem-first generation plan when mined problems exist.
3. Every idea must be evidence-backed and brutally attacked.
4. Avoid generic AI wallet assistants, generic DeFi dashboards, NFT marketplaces, DAO voting clones, and ideas where crypto is ornamental.
5. If evidence is weak, say weak. If sponsor fit is forced, say forced.
6. Do not repeat previous recommendations unless the new version is materially sharper and you explicitly sharpen it.
7. Treat rejected ideas as negative examples. Do not rename a killed idea and present it as new.
8. Prefer ideas connected to recurring problems, but only if the angle is not stale.
9. For each idea, explain how it follows from stored chain knowledge, the hackathon circumstances, judge/sponsor signals, and previous winner patterns.
10. If judge identities, judge blog posts, or previous winner evidence is not present in the provided sources/memory, write "unknown from current sources" instead of inventing it.
11. For problem-derived ideas, set ideaType="problem-derived", originProblem to the source problem, originHackathon to the paired hackathon, and originBounty to the exact bounty/track if one is used.
12. Do not output generic ideas. Each idea must feel chosen for this specific chain + hackathon + evidence context.

Return JSON with this exact shape:
{
  "problems": [
    {
      "chain": "Solana | Ethereum | Base | etc",
      "problem": "specific problem",
      "evidence": "short evidence quote or paraphrase from source",
      "sourceUrl": "https://...",
      "opportunity": "hackathon opportunity",
      "severity": "low | medium | high"
    }
  ],
  "ideas": [
    {
      "id": "idea-1",
      "title": "short title",
      "oneLiner": "one sentence",
      "ideaType": "problem-derived | wildcard",
      "originProblem": "problem this idea solves, or empty for wildcard",
      "originHackathon": "paired hackathon name, or empty if none",
      "originBounty": "exact bounty/track name, or empty if none",
      "knowledgeBasis": "which stored chain knowledge/problem evidence supports this idea",
      "hackathonBasis": "what about the hackathon type/sponsors/prizes/tracks makes this idea fit, or unknown from current sources",
      "judgeBasis": "what judges/judge blogs/sponsor decision signals suggest, or unknown from current sources",
      "winnerPatternBasis": "what previous winner pattern this resembles, or unknown from current sources",
      "evidenceLinks": ["source URL", "source URL"],
      "targetChains": ["chain"],
      "targetSponsors": ["sponsor or ecosystem"],
      "sourceSignals": ["signal with source hint"],
      "whyNow": "why this timing matters",
      "whyCanWin": ["reason", "reason", "reason"],
      "whyShouldNotWin": ["brutal reason", "brutal reason", "brutal reason"],
      "brutalJudgeObjection": "the harshest judge objection",
      "sharpenedVersion": "the sharper version of the idea",
      "cryptoNecessity": "strong | weak | fake",
      "sponsorFit": "real | weak | forced",
      "novelty": "high | medium | low",
      "crowdedness": "high | medium | low",
      "evidenceStrength": "high | medium | low",
      "judgeRisk": "high | medium | low"
    }
  ],
  "brutalSummary": "short blunt summary of what is actually promising and what is likely cope"
}`;
}

function formatMemoryContext(memory: RadarMemoryContext): string {
  const sections: string[] = [];

  if (memory.recentRecommendations.length) {
    sections.push(
      [
        "Recent recommendations to avoid repeating blindly:",
        ...memory.recentRecommendations.map(
          (item) => `- ${item.title} | score=${item.score ?? "n/a"} | verdict=${item.verdict} | at=${item.createdAt}`,
        ),
      ].join("\n"),
    );
  }

  if (memory.rejectedIdeas.length) {
    sections.push(
      [
        "Rejected or weak ideas. Avoid rebranding these unless the new angle is genuinely different:",
        ...memory.rejectedIdeas.map(
          (item) => `- ${item.title} | score=${item.score ?? "n/a"} | reason=${item.reason}`,
        ),
      ].join("\n"),
    );
  }

  if (memory.recurringProblems.length) {
    sections.push(
      [
        "Recurring problem signals across previous runs:",
        ...memory.recurringProblems.map(
          (item) => `- ${item.chain}: ${item.problem} | severity=${item.severity} | seen=${item.seenCount}`,
        ),
      ].join("\n"),
    );
  }

  if (memory.recentKnowledge.length) {
    sections.push(
      [
        "Recent high-importance chain intelligence from the knowledge DB:",
        ...memory.recentKnowledge.map((item) => {
          const signals = item.problemSignals.length ? ` | problems=${item.problemSignals.join("; ")}` : "";
          return `- ${item.chain}: ${item.title} | importance=${item.importanceScore} | ${item.summary}${signals} | ${item.url}`;
        }),
      ].join("\n"),
    );
  }

  if (memory.activeHackathons.length) {
    sections.push(
      [
        "Active hackathon opportunities. Prefer ideas that fit these competitions and sponsor tracks:",
        ...memory.activeHackathons.map(
          (item) =>
            `- ${item.name} (${item.platform}) | score=${item.opportunityScore} | ends=${item.endsAt ?? "unknown"} | tags=${item.tags.join(", ")} | ${item.reason} | ${item.url}`,
        ),
      ].join("\n"),
    );
  }

  if (memory.activeBounties.length) {
    sections.push(
      [
        "Active bounty/track requirements. These outrank general chain problems. Prefer ideas that directly satisfy a track:",
        ...memory.activeBounties.map(
          (item) =>
            `- ${item.hackathonName} / ${item.trackName} | sponsor=${item.sponsor ?? "unknown"} | prize=${item.prize ?? "unknown"} | primitive=${item.requiredPrimitive} | score=${item.opportunityScore} | judging=${item.judgingText.slice(0, 260)} | ${item.hackathonUrl}`,
        ),
      ].join("\n"),
    );
  }

  if (memory.sponsorIntelligence.length) {
    sections.push(
      [
        "Ethereum/EVM sponsor intelligence. Use this to make sponsor-fit precise:",
        ...memory.sponsorIntelligence.map(
          (item) =>
            `- ${item.sponsor} (${item.ecosystem}) | APIs=${item.apis.join(", ")} | rewards=${item.whatTheyReward.join("; ")} | narratives=${item.currentNarratives.join("; ")} | examples=${item.pastWinnerExamples.join("; ")} | confidence=${item.confidence}`,
        ),
      ].join("\n"),
    );
  }

  if (memory.minedProblems.length) {
    sections.push(
      [
        "Mined real builder problems from GitHub issues, StackExchange, and forums. Prefer ideas that solve these:",
        ...memory.minedProblems.map(
          (item) =>
            `- ${item.chain}: ${item.problem} | severity=${item.severity} | evidence=${item.evidenceCount} | angle=${item.hackathonAngle} | examples=${item.exampleUrls.slice(0, 2).join(", ")}`,
        ),
      ].join("\n"),
    );
  }

  if (memory.winnerPatterns.length) {
    sections.push(
      [
        "Historical winner/finalist patterns. Use these to choose ideas that match how similar hackathons reward projects:",
        ...memory.winnerPatterns.map((item) => {
          const archetypes = item.projectArchetypes.length ? ` | archetypes=${item.projectArchetypes.join("; ")}` : "";
          const sponsor = item.sponsorSignals.length ? ` | sponsor=${item.sponsorSignals.join("; ")}` : "";
          const online = item.onlinePresenceSignals.length ? ` | online=${item.onlinePresenceSignals.join("; ")}` : "";
          const behavior = item.buildBehaviorSignals.length ? ` | behavior=${item.buildBehaviorSignals.join("; ")}` : "";
          return `- ${item.ecosystem}/${item.hackathon}: ${item.pattern}${archetypes}${sponsor}${online}${behavior} | confidence=${item.confidence}`;
        }),
      ].join("\n"),
    );
  }

  return sections.length ? sections.join("\n\n") : "No prior memory yet. Treat this as an initial run.";
}

function parseJsonObject(content: string): unknown {
  try {
    return JSON.parse(content);
  } catch {
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Model did not return JSON");
    return JSON.parse(match[0]);
  }
}

function normalizeSynthesis(raw: unknown, request: RadarRequest, sources: FetchedSource[]): OpenAiSynthesis {
  if (!raw || typeof raw !== "object") return fallbackSynthesis(request, sources);
  const record = raw as Record<string, unknown>;
  const problems = Array.isArray(record.problems) ? record.problems.map(normalizeProblem).filter(Boolean) : [];
  const ideas = Array.isArray(record.ideas) ? record.ideas.map(normalizeIdea).filter(Boolean).slice(0, 3) : [];

  const fallback = fallbackSynthesis(request, sources);
  return {
    problems: problems.length ? (problems as ChainProblem[]) : fallback.problems,
    ideas: ideas.length ? (ideas as IdeaCard[]) : fallback.ideas,
    brutalSummary:
      typeof record.brutalSummary === "string" && record.brutalSummary.trim()
        ? record.brutalSummary.trim()
        : fallback.brutalSummary,
  };
}

function normalizeProblem(value: unknown): ChainProblem | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  return {
    chain: stringValue(record.chain, "Unknown"),
    problem: stringValue(record.problem, "Unclear problem"),
    evidence: stringValue(record.evidence, "Evidence not provided"),
    sourceUrl: stringValue(record.sourceUrl, ""),
    opportunity: stringValue(record.opportunity, "Needs sharper opportunity framing"),
    severity: enumValue(record.severity, ["low", "medium", "high"], "medium"),
  };
}

function normalizeIdea(value: unknown, index: number): IdeaCard | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  return {
    id: stringValue(record.id, `idea-${index + 1}`),
    title: stringValue(record.title, `Idea ${index + 1}`),
    oneLiner: stringValue(record.oneLiner, "No one-liner supplied"),
    ideaType: enumValue<NonNullable<IdeaCard["ideaType"]>>(record.ideaType, ["problem-derived", "wildcard"], "problem-derived"),
    originProblem: stringValue(record.originProblem, ""),
    originHackathon: stringValue(record.originHackathon, ""),
    originBounty: stringValue(record.originBounty, ""),
    knowledgeBasis: stringValue(record.knowledgeBasis, "unknown from current sources"),
    hackathonBasis: stringValue(record.hackathonBasis, "unknown from current sources"),
    judgeBasis: stringValue(record.judgeBasis, "unknown from current sources"),
    winnerPatternBasis: stringValue(record.winnerPatternBasis, "unknown from current sources"),
    evidenceLinks: stringArray(record.evidenceLinks),
    targetChains: stringArray(record.targetChains),
    targetSponsors: stringArray(record.targetSponsors),
    sourceSignals: stringArray(record.sourceSignals),
    whyNow: stringValue(record.whyNow, "Timing not proven"),
    whyCanWin: stringArray(record.whyCanWin),
    whyShouldNotWin: stringArray(record.whyShouldNotWin),
    brutalJudgeObjection: stringValue(record.brutalJudgeObjection, "This idea may be too generic."),
    sharpenedVersion: stringValue(record.sharpenedVersion, "Narrow the idea to one painful workflow."),
    cryptoNecessity: enumValue(record.cryptoNecessity, ["strong", "weak", "fake"], "weak"),
    sponsorFit: enumValue(record.sponsorFit, ["real", "weak", "forced"], "weak"),
    novelty: enumValue(record.novelty, ["high", "medium", "low"], "medium"),
    crowdedness: enumValue(record.crowdedness, ["high", "medium", "low"], "medium"),
    evidenceStrength: enumValue(record.evidenceStrength, ["high", "medium", "low"], "low"),
    judgeRisk: enumValue(record.judgeRisk, ["high", "medium", "low"], "medium"),
  };
}

function stringValue(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
}

function enumValue<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === "string" && options.includes(value as T) ? (value as T) : fallback;
}

function fallbackSynthesis(request: RadarRequest, sources: FetchedSource[]): OpenAiSynthesis {
  const chain = request.focusChains[0] || "Web3";
  const readableSources = sources.filter((source) => source.text).slice(0, 3);
  const sourceSignals = readableSources.map((source) => `${source.title}: ${source.url}`);

  return {
    problems: [
      {
        chain,
        problem: "The agent needs OpenAI synthesis to extract precise problems from sources.",
        evidence: "OPENAI_API_KEY is missing or synthesis failed, so this is a placeholder problem.",
        sourceUrl: readableSources[0]?.url ?? "",
        opportunity: "Set OPENAI_API_KEY and rerun to get evidence-backed opportunities.",
        severity: "medium",
      },
    ],
    ideas: Array.from({ length: 3 }, (_, index) => ({
      id: `idea-${index + 1}`,
      title: `Evidence-backed idea slot ${index + 1}`,
      oneLiner: "Set OPENAI_API_KEY to generate a real idea from the research corpus.",
      ideaType: "problem-derived",
      originProblem: "Missing model synthesis",
      originHackathon: "",
      originBounty: "",
      knowledgeBasis: "unknown from current sources",
      hackathonBasis: "unknown from current sources",
      judgeBasis: "unknown from current sources",
      winnerPatternBasis: "unknown from current sources",
      evidenceLinks: [],
      targetChains: request.focusChains.length ? request.focusChains : [chain],
      targetSponsors: [],
      sourceSignals,
      whyNow: "The research loop is wired, but model synthesis is not configured yet.",
      whyCanWin: ["The pipeline can fetch sources and score once API keys are set."],
      whyShouldNotWin: ["This is a placeholder, not a real idea.", "Do not submit this.", "No evidence-backed thesis yet."],
      brutalJudgeObjection: "This is not an idea. It is a missing API key warning.",
      sharpenedVersion: "Add OPENAI_API_KEY in .env.local and rerun.",
      cryptoNecessity: "weak",
      sponsorFit: "forced",
      novelty: "low",
      crowdedness: "high",
      evidenceStrength: "low",
      judgeRisk: "high",
    })),
    brutalSummary: "OpenAI synthesis is not configured, so the app cannot honestly claim it found winning ideas yet.",
  };
}
