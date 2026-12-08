import type { IdeaCard, JevScore, JudgePersonaScore, RankedIdea } from "./types";
import { getRealEnv } from "./env";

const GEMINI_DECISIONS_URL = "https://generativelanguage.googleapis.com/v1beta/decisions";

type DecisionAnswer = {
  type?: "score" | "noul" | "choice";
  score?: number;
  noul?: number;
  choice?: string;
  confidence?: number;
};

export function getJudgeModel(): string {
  return getRealEnv("GEMINI_DECISION_MODEL") || "gemini-decision-1";
}

export function getJevModel(): string {
  return getJudgeModel();
}

export function hasDecisionJudgeKey(): boolean {
  return Boolean(getDecisionJudgeApiKey());
}

export async function rankIdeasWithJev(ideas: IdeaCard[]): Promise<RankedIdea[]> {
  const scored = await Promise.all(ideas.map(scoreIdea));
  return scored.sort((a, b) => b.score - a.score);
}

async function scoreIdea(idea: IdeaCard): Promise<RankedIdea> {
  const jev = hasDecisionJudgeKey() ? await scoreWithGeminiDecisionsApi(idea) : fallbackJevScore(idea);
  const score = computeWinScore(jev);
  return {
    ...idea,
    score,
    verdict: jev.verdict,
    jev,
    judgeVotes: computeJudgeVotes(score, jev.killProbability),
    judgePanel: buildJudgePanel(idea, jev, score),
  };
}

async function scoreWithGeminiDecisionsApi(idea: IdeaCard): Promise<JevScore> {
  const apiKey = getDecisionJudgeApiKey();
  if (!apiKey) return fallbackJevScore(idea);

  try {
    const response = await fetch(GEMINI_DECISIONS_URL, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: getJudgeModel(),
        input: JSON.stringify(idea, null, 2),
        questions: {
          problem_real: {
            type: "score",
            instructions: "How real and well-supported is the user/ecosystem problem behind this idea?",
            criteria: ["Mostly unsupported narrative", "Some evidence but not decisive", "Strong concrete evidence of a real problem"],
          },
          crypto_necessity: {
            type: "score",
            instructions: "How necessary is blockchain or crypto for this idea?",
            criteria: ["Crypto is fake or ornamental", "Crypto helps but is not essential", "Crypto is structurally required"],
          },
          novelty: {
            type: "score",
            instructions: "How novel is this hackathon idea compared with common Web3 hackathon projects?",
            criteria: ["Generic or overbuilt", "Some differentiated angle", "Fresh, sharp, and underbuilt"],
          },
          sponsor_fit: {
            type: "score",
            instructions: "How real is the sponsor or ecosystem fit?",
            criteria: ["Forced sponsor-fit theater", "Weak but possible sponsor fit", "Clear and natural sponsor fit"],
          },
          judge_risk: {
            type: "score",
            instructions: "How likely are judges to reject this idea after hearing the pitch?",
            criteria: ["Low rejection risk", "Meaningful risk", "High rejection risk"],
          },
          kill_probability: {
            type: "noul",
            instructions: "This idea should be killed rather than recommended because it is generic, fake-crypto, crowded, unsupported, or sponsor-fit theater.",
          },
          verdict: {
            type: "choice",
            instructions: "What should JudgeSwarm do with this idea?",
            criteria: {
              build: "Recommend as a top candidate",
              reframe: "Keep only if reframed sharply",
              kill: "Reject and do not recommend",
            },
          },
        },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      return { ...fallbackJevScore(idea), raw: { error: `Gemini Decisions ${response.status}: ${text.slice(0, 300)}` } };
    }

    const raw = (await response.json()) as {
      answers?: Record<string, DecisionAnswer>;
      usage?: unknown;
    };
    const answers = raw.answers ?? {};
    const fallback = fallbackJevScore(idea);

    return {
      problemReal: normalizeScore(answers.problem_real?.score),
      cryptoNecessity: normalizeScore(answers.crypto_necessity?.score),
      novelty: normalizeScore(answers.novelty?.score),
      sponsorFit: normalizeScore(answers.sponsor_fit?.score),
      judgeRisk: normalizeScore(answers.judge_risk?.score),
      killProbability: clamp01(answers.kill_probability?.noul ?? fallback.killProbability),
      verdict: normalizeVerdict(answers.verdict?.choice, fallback.verdict),
      confidence: averageConfidence(Object.values(answers).map((answer) => answer.confidence)),
      raw,
    };
  } catch (error) {
    return {
      ...fallbackJevScore(idea),
      raw: { error: error instanceof Error ? error.message : "Unknown Gemini Decisions error" },
    };
  }
}

function getDecisionJudgeApiKey(): string | undefined {
  return getRealEnv("GEMINI_API_KEY") || getRealEnv("GOOGLE_API_KEY");
}

export function fallbackJevScore(idea: IdeaCard): JevScore {
  const problemReal = labelScore(idea.evidenceStrength, { high: 86, medium: 58, low: 24 });
  const cryptoNecessity = labelScore(idea.cryptoNecessity, { strong: 88, weak: 45, fake: 4 });
  const novelty = labelScore(idea.novelty, { high: 86, medium: 56, low: 18 });
  const sponsorFit = labelScore(idea.sponsorFit, { real: 84, weak: 48, forced: 8 });
  const judgeRisk = labelScore(idea.judgeRisk, { low: 18, medium: 52, high: 84 });
  const killProbability = clamp01((judgeRisk + (100 - cryptoNecessity) + (100 - novelty)) / 300);
  const verdict = cryptoNecessity < 20 || sponsorFit < 15 || novelty < 20 ? "kill" : killProbability > 0.56 ? "reframe" : "build";

  return {
    problemReal,
    cryptoNecessity,
    novelty,
    sponsorFit,
    judgeRisk,
    killProbability,
    verdict,
    confidence: 0.35,
  };
}

export function computeWinScore(score: JevScore): number {
  const raw =
    score.problemReal * 0.23 +
    score.cryptoNecessity * 0.21 +
    score.novelty * 0.18 +
    score.sponsorFit * 0.16 +
    (100 - score.judgeRisk) * 0.14 +
    (100 - score.killProbability * 100) * 0.08;
  const verdictPenalty = score.verdict === "kill" ? 24 : score.verdict === "reframe" ? 8 : 0;
  return Math.round(clamp(raw - verdictPenalty, 0, 100));
}

function computeJudgeVotes(score: number, killProbability: number): RankedIdea["judgeVotes"] {
  const no = clamp(Math.round((100 - score) * 0.42 + killProbability * 22), 0, 100);
  const yes = clamp(Math.round(score * 0.68 - killProbability * 12), 0, 100 - no);
  const maybe = clamp(100 - yes - no, 0, 100);
  return { yes, maybe, no };
}

function buildJudgePanel(idea: IdeaCard, jev: JevScore, winScore: number): JudgePersonaScore[] {
  const rows: Array<[string, number, string]> = [
    ["Technical judge", (jev.problemReal + jev.novelty) / 2, "Is this technically real or just a pitch?"],
    ["Sponsor judge", jev.sponsorFit, "Does this naturally use sponsor infrastructure?"],
    ["Crypto-necessity judge", jev.cryptoNecessity, "Would this still work without crypto?"],
    ["Past-winner judge", (jev.novelty + jev.problemReal + jev.sponsorFit) / 3, "Does this resemble projects judges reward without being a clone?"],
    ["Skeptic judge", 100 - jev.killProbability * 100, idea.brutalJudgeObjection],
    ["Product judge", jev.problemReal, "Is the pain concrete enough for a user to care?"],
    ["Demo judge", (winScore + jev.novelty) / 2, "Will the idea land fast in a short demo?"],
    ["Ecosystem judge", (jev.problemReal + jev.sponsorFit) / 2, "Does this actually help the chain or ecosystem?"],
    ["Security judge", 100 - jev.judgeRisk, "Are the claims dangerous, vague, or overpromised?"],
    ["Brutal final judge", winScore, "Would I personally advance this over a strong field?"],
  ];

  return rows.map(([persona, rawScore, objection]) => {
    const score = Math.round(clamp(rawScore, 0, 100));
    return {
      persona,
      score,
      vote: score >= 70 ? "yes" : score >= 45 ? "maybe" : "no",
      objection,
    };
  });
}

function normalizeScore(value: number | undefined): number {
  if (typeof value !== "number" || Number.isNaN(value)) return 50;
  return Math.round(clamp((value / 2) * 100, 0, 100));
}

function normalizeVerdict(value: string | undefined, fallback: JevScore["verdict"]): JevScore["verdict"] {
  return value === "build" || value === "reframe" || value === "kill" ? value : fallback;
}

function averageConfidence(values: Array<number | undefined>): number {
  const clean = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (!clean.length) return 0.5;
  return Math.round((clean.reduce((sum, value) => sum + value, 0) / clean.length) * 100) / 100;
}

function labelScore<T extends string>(label: T, map: Record<T, number>): number {
  return map[label] ?? 50;
}

function clamp01(value: number): number {
  return Math.round(clamp(value, 0, 1) * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
