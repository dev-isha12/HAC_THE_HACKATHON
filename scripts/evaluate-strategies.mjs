import fs from "node:fs";
import { FIXTURES, STRATEGIES, generateIdeas, evaluate, noModelBaselineIdeas, printDevSetWarning } from "./evaluate-past-hackathon.mjs";

const SCORABLE_FIXTURES = FIXTURES.filter((fixture) => !fixture.pendingWinnerData);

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
  const lessons = [
    "Treat sponsor track wording as binding. If a track names a protocol/API/chain, propose direct implementations, not adjacent apps.",
    "For broad ETHGlobal events, always cover at least one consumer/social/payment idea, one privacy/security idea, one cross-chain idea, and one AI/DeFi idea when those narratives are present.",
    "Prefer concrete demo artifacts over categories: adapters, modules, test harnesses, wallets, proof flows, checkout flows, games, or simulators.",
    "If previous winner or judge evidence is unavailable, say unknown instead of inventing judge preferences.",
  ];

  return {
    generatedAt: new Date().toISOString(),
    lessons,
    persistentMisses: allMisses.slice(0, 10),
  };
}

async function runStrategy(strategyId) {
  const strategy = STRATEGIES[strategyId];
  const results = [];
  for (const fixture of SCORABLE_FIXTURES) {
    const ideas = await generateIdeas(fixture, strategy);
    const result = evaluate(fixture, ideas);
    result.strategyId = strategyId;
    result.strategyName = strategy.name;
    results.push(result);
  }

  const totalHits = results.reduce((sum, result) => sum + result.hitCount, 0);
  const totalNear = results.reduce((sum, result) => sum + result.nearCount, 0);
  const totalIdeas = results.length * 5;
  return {
    strategyId,
    strategyName: strategy.name,
    totalHits,
    totalNear,
    totalIdeas,
    score: totalHits * 2 + totalNear,
    results,
  };
}

printDevSetWarning(SCORABLE_FIXTURES);
const selected = process.argv.slice(2);
const strategyIds = selected.length ? selected : Object.keys(STRATEGIES);
const strategyResults = [];

for (const strategyId of strategyIds) {
  if (!STRATEGIES[strategyId]) {
    console.error(`Unknown strategy "${strategyId}"`);
    process.exit(1);
  }
  console.log(`\nRunning strategy: ${strategyId} (${STRATEGIES[strategyId].name})`);
  const result = await runStrategy(strategyId);
  strategyResults.push(result);
  console.log(`hits=${result.totalHits}/${result.totalIdeas} near=${result.totalNear}/${result.totalIdeas} score=${result.score}`);
}

strategyResults.sort((a, b) => b.score - a.score);

const baselineResults = SCORABLE_FIXTURES.map((fixture) => evaluate(fixture, noModelBaselineIdeas(fixture)));
const baselineHits = baselineResults.reduce((sum, result) => sum + result.hitCount, 0);
const baselineNear = baselineResults.reduce((sum, result) => sum + result.nearCount, 0);
const baselineIdeas = SCORABLE_FIXTURES.length * 5;
const noModelBaseline = {
  totalHits: baselineHits,
  totalNear: baselineNear,
  totalIdeas: baselineIdeas,
  score: baselineHits * 2 + baselineNear,
};

console.log("\n# Strategy leaderboard");
for (const [index, result] of strategyResults.entries()) {
  console.log(`${index + 1}. ${result.strategyName} — hits ${result.totalHits}/${result.totalIdeas}, near ${result.totalNear}/${result.totalIdeas}, score ${result.score}`);
}
console.log(`   No-model baseline — hits ${noModelBaseline.totalHits}/${baselineIdeas}, near ${noModelBaseline.totalNear}/${baselineIdeas}, score ${noModelBaseline.score}`);

const lessons = deriveLessons(strategyResults);
fs.mkdirSync("docs/generated", { recursive: true });
fs.writeFileSync(
  "docs/generated/eval-lessons.json",
  JSON.stringify(
    {
      leaderboard: strategyResults.map((result) => ({
        strategyId: result.strategyId,
        strategyName: result.strategyName,
        totalHits: result.totalHits,
        totalNear: result.totalNear,
        totalIdeas: result.totalIdeas,
        score: result.score,
      })),
      split: "dev",
      noModelBaseline,
      ...lessons,
    },
    null,
    2,
  ),
);
console.log("\nWrote docs/generated/eval-lessons.json");
