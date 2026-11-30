export type SourceKind =
  | "protocol_blog"
  | "hackathon"
  | "sponsor"
  | "github"
  | "forum"
  | "custom";

export type SourceSeed = {
  id: string;
  title: string;
  url: string;
  kind: SourceKind;
  chains: string[];
  topics: string[];
  weight: number;
  discovery?: "seed" | "custom" | "jina";
};

export type FetchedSource = SourceSeed & {
  fetchedAt: string;
  ok: boolean;
  status?: number;
  contentType?: string;
  text: string;
  error?: string;
};

export type ChainProblem = {
  chain: string;
  problem: string;
  evidence: string;
  sourceUrl: string;
  opportunity: string;
  severity: "low" | "medium" | "high";
};

export type IdeaCard = {
  id: string;
  title: string;
  oneLiner: string;
  targetChains: string[];
  targetSponsors: string[];
  sourceSignals: string[];
  whyNow: string;
  whyCanWin: string[];
  whyShouldNotWin: string[];
  brutalJudgeObjection: string;
  sharpenedVersion: string;
  cryptoNecessity: "strong" | "weak" | "fake";
  sponsorFit: "real" | "weak" | "forced";
  novelty: "high" | "medium" | "low";
  crowdedness: "high" | "medium" | "low";
  evidenceStrength: "high" | "medium" | "low";
  judgeRisk: "high" | "medium" | "low";
};

export type JevScore = {
  problemReal: number;
  cryptoNecessity: number;
  novelty: number;
  sponsorFit: number;
  judgeRisk: number;
  killProbability: number;
  verdict: "build" | "reframe" | "kill";
  confidence: number;
  raw?: unknown;
};

export type JudgePersonaScore = {
  persona: string;
  score: number;
  vote: "yes" | "maybe" | "no";
  objection: string;
};

export type RankedIdea = IdeaCard & {
  score: number;
  verdict: "build" | "reframe" | "kill";
  jev: JevScore;
  judgeVotes: {
    yes: number;
    maybe: number;
    no: number;
  };
  judgePanel: JudgePersonaScore[];
};

export type RadarRequest = {
  builderProfile: string;
  hackathonContext: string;
  focusChains: string[];
  customSources: string[];
  maxSources: number;
};

export type RadarResult = {
  runId: string;
  createdAt: string;
  model: {
    openai: string;
    jev: string;
  };
  environment: {
    hasOpenAiKey: boolean;
    hasTypesafeKey: boolean;
    hasDatabaseUrl: boolean;
    jinaEnabled: boolean;
  };
  inputs: RadarRequest;
  sources: FetchedSource[];
  problems: ChainProblem[];
  ideas: RankedIdea[];
  recommendedIdeaId: string | null;
  brutalSummary: string;
  warnings: string[];
};
