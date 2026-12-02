import fs from "node:fs";
import { SOLANA_FIXTURES, SOLANA_STRATEGIES, evaluate, generateIdeas } from "./evaluate-solana-hackathon.mjs";

function missedPatternCounts(results) {
  const counts = new Map();
  for (const result of results) {
    for (const pattern of result.missedPatterns) counts.set(pattern, (counts.get(pattern) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([pattern, count]) => ({ pattern, count }));
}

function deriveLessons(strategyResults) {
  const allMisses = missedPatternCounts(strategyResults.flatMap((result) => result.results));
  const best = strategyResults[0];
  const lessons = [
    "Use strict Solana time-travel rules: do not count exact winner-name leaks as predictive skill.",
    "A Solana prediction must name a concrete Solana primitive, runtime surface, wallet/payment flow, or program-level artifact.",
    "Colosseum hackathons reward startup wedges; exact tracks matter, but generic sponsor-name or category matching is not enough.",
    "Consumer/mobile/payment ideas need a distribution wedge and a transaction users would actually perform.",
    "Infrastructure ideas need a specific Solana pain: RPC/indexing, transaction debugging, IDLs, wallets, program deployment, or performance.",
  ];

  if (best) lessons.unshift(`Current best strict Solana strategy: ${best.strategyName} (${best.strategyId}) with strict score ${best.totalStrictScore}.`);
  return {
    generatedAt: new Date().toISOString(),
    lessons,
    persistentMisses: allMisses.slice(0, 12),
  };
}

async function runStrategy(strategyId) {
  const strategy = SOLANA_STRATEGIES[strategyId];
  const results = [];
  for (const fixture of SOLANA_FIXTURES) {
    const ideas = await generateIdeas(fixture, strategy);
    const result = evaluate(fixture, ideas);
    result.strategyId = strategyId;
    result.strategyName = strategy.name;
    results.push(result);
  }

  return {
    strategyId,
    strategyName: strategy.name,
    totalStrictScore: results.reduce((sum, result) => sum + result.strictScore, 0),
    totalUniqueHits: results.reduce((sum, result) => sum + result.uniqueHitCount, 0),
    totalUniqueNear: results.reduce((sum, result) => sum + result.uniqueNearCount, 0),
    totalIdeaHits: results.reduce((sum, result) => sum + result.ideaHitCount, 0),
    totalIdeaNear: results.reduce((sum, result) => sum + result.ideaNearCount, 0),
    totalLeakPenalty: results.reduce((sum, result) => sum + result.leakPenalty, 0),
    totalGenericPenalty: results.reduce((sum, result) => sum + result.genericPenalty, 0),
    totalDuplicatePenalty: results.reduce((sum, result) => sum + result.duplicatePenalty, 0),
    totalIdeas: results.reduce((sum, result) => sum + result.ideaCount, 0),
    totalWinners: results.reduce((sum, result) => sum + result.winnerCount, 0),
    results,
  };
}

const selected = process.argv.slice(2);
const strategyIds = selected.length ? selected : Object.keys(SOLANA_STRATEGIES);
const strategyResults = [];

for (const strategyId of strategyIds) {
  if (!SOLANA_STRATEGIES[strategyId]) {
    console.error(`Unknown Solana strategy "${strategyId}"`);
    process.exit(1);
  }
  console.log(`\nRunning Solana strategy: ${strategyId} (${SOLANA_STRATEGIES[strategyId].name})`);
  const result = await runStrategy(strategyId);
  strategyResults.push(result);
  console.log(
    `strict=${result.totalStrictScore} uniqueHits=${result.totalUniqueHits}/${result.totalWinners} uniqueNear=${result.totalUniqueNear}/${result.totalWinners} leaks=${result.totalLeakPenalty} generic=${result.totalGenericPenalty}`,
  );
}

strategyResults.sort(
  (a, b) =>
    b.totalStrictScore - a.totalStrictScore ||
    b.totalUniqueHits - a.totalUniqueHits ||
    b.totalUniqueNear - a.totalUniqueNear ||
    a.totalLeakPenalty - b.totalLeakPenalty,
);

console.log("\n# Strict Solana strategy leaderboard");
for (const [index, result] of strategyResults.entries()) {
  console.log(
    `${index + 1}. ${result.strategyName} — strict ${result.totalStrictScore}, unique hits ${result.totalUniqueHits}/${result.totalWinners}, unique near ${result.totalUniqueNear}/${result.totalWinners}, leaks ${result.totalLeakPenalty}, generic ${result.totalGenericPenalty}`,
  );
}

const lessons = deriveLessons(strategyResults);
fs.mkdirSync("docs/generated", { recursive: true });
fs.writeFileSync(
  "docs/generated/solana-eval-lessons.json",
  JSON.stringify(
    {
      leaderboard: strategyResults.map((result) => ({
        strategyId: result.strategyId,
        strategyName: result.strategyName,
        totalStrictScore: result.totalStrictScore,
        totalUniqueHits: result.totalUniqueHits,
        totalUniqueNear: result.totalUniqueNear,
        totalIdeaHits: result.totalIdeaHits,
        totalIdeaNear: result.totalIdeaNear,
        totalLeakPenalty: result.totalLeakPenalty,
        totalGenericPenalty: result.totalGenericPenalty,
        totalDuplicatePenalty: result.totalDuplicatePenalty,
        totalIdeas: result.totalIdeas,
        totalWinners: result.totalWinners,
      })),
      ...lessons,
    },
    null,
    2,
  ),
);
console.log("\nWrote docs/generated/solana-eval-lessons.json");
