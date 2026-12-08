import type { FetchedSource, RadarRequest, RadarResult, RankedIdea } from "./types";

export function createMockRadarResult(input: Partial<RadarRequest>): RadarResult {
  const createdAt = new Date().toISOString();
  const runId = `smoke-${createdAt.replace(/[:.]/g, "-")}`;
  const request: RadarRequest = {
    builderProfile: input.builderProfile ?? "Smoke-test builder",
    hackathonContext: input.hackathonContext ?? "Smoke-test hackathon context",
    focusChains: input.focusChains ?? ["Solana", "Base"],
    customSources: input.customSources ?? [],
    maxSources: input.maxSources ?? 8,
    strategyProfile: input.strategyProfile ?? "mixed",
    smokeMode: true,
  };

  const sources: FetchedSource[] = [
    {
      id: "smoke-source-1",
      title: "Smoke source: Web3 builder pain",
      url: "https://example.com/web3-builder-pain",
      kind: "custom",
      chains: request.focusChains,
      topics: ["smoke-test", "developer pain"],
      weight: 1,
      discovery: "custom",
      fetchedAt: createdAt,
      ok: true,
      status: 200,
      contentType: "text/plain",
      text: "Developers need sharper debugging, sponsor-aligned primitives, and demoable workflows.",
    },
  ];

  const ideas: RankedIdea[] = Array.from({ length: 3 }, (_, index) => {
    const score = 82 - index * 3;
    return {
      id: `idea-${index + 1}`,
      title: index === 0 ? "Smoke-Test Transaction Assertion Studio" : `Smoke-Test Idea ${index + 1}`,
      oneLiner: "A concise Web3 hackathon idea used to validate UI rendering without spending model tokens.",
      ideaType: "problem-derived",
      originProblem: "Smoke-test transaction failures are hard to debug",
      originHackathon: "Smoke Hackathon",
      originBounty: "Smoke bounty",
      knowledgeBasis: "Synthetic smoke-mode chain knowledge.",
      hackathonBasis: "Synthetic smoke-mode hackathon context.",
      judgeBasis: "unknown from current sources",
      winnerPatternBasis: "unknown from current sources",
      evidenceLinks: ["https://example.com/web3-builder-pain"],
      targetChains: request.focusChains,
      targetSponsors: ["Developer tooling", "Wallet infra"],
      sourceSignals: ["Smoke source: developer pain"],
      whyNow: "Smoke mode validates the product loop quickly without calling external models.",
      whyCanWin: ["Clear problem", "Demoable", "Sponsor-adjacent"],
      whyShouldNotWin: ["Synthetic result", "Not evidence-backed", "Must never be used as a real recommendation"],
      brutalJudgeObjection: "This is a mock result, not a real idea. Do not confuse smoke tests with intelligence.",
      sharpenedVersion: "Use real radar mode for actual idea selection.",
      cryptoNecessity: "strong",
      sponsorFit: "real",
      novelty: "medium",
      crowdedness: "medium",
      evidenceStrength: "low",
      judgeRisk: "medium",
      score,
      verdict: index < 3 ? "build" : index < 7 ? "reframe" : "kill",
      jev: {
        problemReal: 70,
        cryptoNecessity: 75,
        novelty: 65,
        sponsorFit: 72,
        judgeRisk: 45,
        killProbability: 0.24,
        verdict: index < 3 ? "build" : index < 7 ? "reframe" : "kill",
        confidence: 0.1,
      },
      judgeVotes: {
        yes: Math.max(20, score - 20),
        maybe: 24,
        no: Math.max(0, 96 - score),
      },
      judgePanel: [
        {
          persona: "Smoke judge",
          score,
          vote: score >= 70 ? "yes" : score >= 45 ? "maybe" : "no",
          objection: "Synthetic smoke-test panel.",
        },
      ],
    };
  });

  return {
    runId,
    createdAt,
    model: {
      openai: "mock",
      jev: "local",
    },
    environment: {
      hasOpenAiKey: true,
      hasDecisionJudgeKey: false,
      hasDatabaseUrl: true,
      jinaEnabled: true,
      judgeMode: "local",
    },
    inputs: request,
    sources,
    problems: [
      {
        chain: request.focusChains[0] ?? "Web3",
        problem: "Smoke mode problem signal",
        evidence: "Synthetic evidence used only for browser validation.",
        sourceUrl: sources[0].url,
        opportunity: "Validate UI states quickly.",
        severity: "medium",
      },
    ],
    ideas,
    recommendedIdeaId: ideas[0].id,
    brutalSummary: "Smoke mode passed. This result is intentionally fake and should not be used for hackathon strategy.",
    warnings: ["Smoke mode: external model/search/database writes were skipped."],
  };
}
