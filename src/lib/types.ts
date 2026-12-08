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
  ideaType?: "problem-derived" | "wildcard";
  originProblem?: string;
  originHackathon?: string;
  originBounty?: string;
  knowledgeBasis?: string;
  hackathonBasis?: string;
  judgeBasis?: string;
  winnerPatternBasis?: string;
  evidenceLinks?: string[];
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
  strategyProfile: "ethereum" | "solana" | "base" | "monad" | "mixed";
  smokeMode?: boolean;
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
    hasDecisionJudgeKey: boolean;
    hasDatabaseUrl: boolean;
    jinaEnabled: boolean;
    judgeMode: "gemini" | "local";
  };
  inputs: RadarRequest;
  sources: FetchedSource[];
  problems: ChainProblem[];
  ideas: RankedIdea[];
  recommendedIdeaId: string | null;
  brutalSummary: string;
  warnings: string[];
};

export type RecentRun = {
  runId: string;
  createdAt: string;
  recommendedIdeaId: string | null;
  recommendedIdeaTitle: string | null;
  topScore: number | null;
  sourceCount: number;
  jinaSourceCount: number;
  ideaCount: number;
};

export type RadarMemoryContext = {
  recentRecommendations: Array<{
    title: string;
    score: number | null;
    verdict: string;
    createdAt: string;
  }>;
  rejectedIdeas: Array<{
    title: string;
    reason: string;
    score: number | null;
    createdAt: string;
  }>;
  recurringProblems: Array<{
    chain: string;
    problem: string;
    severity: string;
    seenCount: number;
    lastSeenAt: string;
  }>;
  recentKnowledge: Array<{
    chain: string;
    title: string;
    url: string;
    summary: string;
    importanceScore: number;
    problemSignals: string[];
    publishedAt: string | null;
  }>;
  activeHackathons: Array<{
    name: string;
    url: string;
    platform: string;
    endsAt: string | null;
    opportunityScore: number;
    reason: string;
    tags: string[];
  }>;
  activeBounties: Array<{
    hackathonName: string;
    hackathonUrl: string;
    trackName: string;
    sponsor: string | null;
    prize: string | null;
    requiredPrimitive: string;
    judgingText: string;
    opportunityScore: number;
    tags: string[];
  }>;
  minedProblems: Array<{
    chain: string;
    problem: string;
    severity: string;
    evidenceCount: number;
    hackathonAngle: string;
    exampleUrls: string[];
  }>;
  winnerPatterns: Array<{
    ecosystem: string;
    hackathon: string;
    pattern: string;
    projectArchetypes: string[];
    sponsorSignals: string[];
    onlinePresenceSignals: string[];
    buildBehaviorSignals: string[];
    confidence: string;
  }>;
  sponsorIntelligence: Array<{
    sponsor: string;
    ecosystem: string;
    apis: string[];
    whatTheyReward: string[];
    pastWinnerExamples: string[];
    currentNarratives: string[];
    confidence: string;
  }>;
};

export type KnowledgeCandidate = {
  id: string;
  chain: string;
  sourceName: string;
  sourceType: "rss" | "blog" | "search" | "hackathon" | "forum";
  title: string;
  url: string;
  publishedAt: string | null;
};

export type KnowledgeItem = KnowledgeCandidate & {
  discoveredAt: string;
  lastCheckedAt: string;
  summary: string;
  problemSignals: string[];
  opportunitySignals: string[];
  importanceScore: number;
  rawText: string;
};

export type KnowledgeRefreshResult = {
  runId: string;
  mode: "weekly" | "backfill";
  chains: string[];
  discovered: number;
  fetched: number;
  stored: number;
  skipped: number;
  warnings: string[];
};

export type KnowledgeStat = {
  chain: string;
  count: number;
  avgImportance: number;
  latestAt: string | null;
};

export type HackathonOpportunity = {
  id: string;
  name: string;
  url: string;
  platform: "Devpost" | "ETHGlobal" | "DoraHacks" | "Jina" | "Other";
  source: string;
  description: string;
  startsAt: string | null;
  endsAt: string | null;
  mode: "online" | "offline" | "hybrid" | "unknown";
  eventType: "async" | "online" | "bounty" | "grant" | "irl" | "conference" | "unknown";
  onlineEligible: boolean;
  strategicUse: "target" | "trend";
  location: string | null;
  prizePool: string | null;
  chains: string[];
  tags: string[];
  opportunityScore: number;
  reason: string;
  discoveredAt: string;
  lastCheckedAt: string;
};

export type HackathonRefreshResult = {
  runId: string;
  discovered: number;
  stored: number;
  top: HackathonOpportunity[];
  warnings: string[];
};

export type ProblemEvidence = {
  id: string;
  chain: string;
  sourceType: "github_issue" | "stackexchange" | "forum" | "knowledge";
  sourceName: string;
  title: string;
  url: string;
  body: string;
  tags: string[];
  createdAt: string | null;
  discoveredAt: string;
};

export type ChainProblemCluster = {
  id: string;
  chain: string;
  category: string;
  problem: string;
  summary: string;
  severity: "low" | "medium" | "high";
  evidenceCount: number;
  sources: string[];
  exampleUrls: string[];
  hackathonAngle: string;
  updatedAt: string;
};

export type ProblemRefreshResult = {
  runId: string;
  chains: string[];
  evidenceFound: number;
  clustersStored: number;
  top: ChainProblemCluster[];
  warnings: string[];
};

export type WinnerPattern = {
  id: string;
  ecosystem: "Ethereum" | "Solana" | "Base" | "Monad" | "Multi-chain";
  hackathon: string;
  year: number | null;
  eventDate: string | null;
  sourceUrl: string;
  pattern: string;
  projectArchetypes: string[];
  sponsorSignals: string[];
  onlinePresenceSignals: string[];
  buildBehaviorSignals: string[];
  winnerExamples: string[];
  confidence: "low" | "medium" | "high";
  discoveredAt: string;
  lastCheckedAt: string;
};

export type WinnerPatternRefreshResult = {
  runId: string;
  mode: "refresh" | "backfill";
  discoveredSources: number;
  patternsStored: number;
  top: WinnerPattern[];
  warnings: string[];
};

export type BountyTrack = {
  id: string;
  hackathonName: string;
  hackathonUrl: string;
  platform: string;
  trackName: string;
  sponsor: string | null;
  prize: string | null;
  requiredPrimitive: string;
  judgingText: string;
  rawText: string;
  tags: string[];
  opportunityScore: number;
  discoveredAt: string;
  lastCheckedAt: string;
};

export type BountyRefreshResult = {
  runId: string;
  hackathonsScanned: number;
  tracksFound: number;
  tracksStored: number;
  top: BountyTrack[];
  warnings: string[];
};

export type SponsorIntelligence = {
  id: string;
  sponsor: string;
  ecosystem: "Ethereum" | "Solana" | "Base" | "Monad" | "Multi-chain";
  apis: string[];
  whatTheyReward: string[];
  pastWinnerExamples: string[];
  docsOrBlogSources: string[];
  currentNarratives: string[];
  confidence: "low" | "medium" | "high";
  discoveredAt: string;
  lastCheckedAt: string;
};

export type SponsorRefreshResult = {
  runId: string;
  sponsorsScanned: number;
  stored: number;
  top: SponsorIntelligence[];
  warnings: string[];
};
