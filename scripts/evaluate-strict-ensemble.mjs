import fs from "node:fs";
import { FIXTURES, STRATEGIES, generateIdeas, printDevSetWarning } from "./evaluate-past-hackathon.mjs";
import { strictEvaluate, strictNoModelBaseline } from "./evaluate-strict.mjs";

const DEFAULT_STRATEGIES = ["sponsorLiteral", "bountyLiteral", "archetypeLiteral", "ethContextModel"];
const strategyIds = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_STRATEGIES;

function ideaKey(idea) {
  return `${idea.title} ${idea.oneLiner}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2)
    .slice(0, 12)
    .join(" ");
}

function preEventIdeaScore(idea) {
  const text = `${idea.title} ${idea.oneLiner} ${idea.targetTrack} ${idea.whyThisCouldWin} ${idea.evidenceUsed?.join(" ") ?? ""}`.toLowerCase();
  let score = 0;
  for (const term of ["1inch", "fusion+", "limit order", "eip-7702", "world id", "uniswap", "prediction", "privacy", "bitcoin", "atomic", "sms", "local currency", "p2p"]) {
    if (text.includes(term)) score += 3;
  }
  for (const term of ["adapter", "module", "hook", "wallet", "checkout", "market", "transfer", "exchange", "escrow", "resolver", "game"]) {
    if (text.includes(term)) score += 2;
  }
  for (const generic of ["dashboard", "platform", "assistant", "copilot"]) {
    if (text.includes(generic)) score -= 2;
  }
  return score;
}

function selectTopIdeas(fixture, ideas, limit = 5) {
  const deduped = [];
  const seen = new Set();
  for (const idea of ideas) {
    const key = ideaKey(idea);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(idea);
  }

  const ranked = deduped
    .map((idea) => ({
      idea,
      score: preEventIdeaScore(idea),
      family: familyKey(idea),
    }))
    .sort((a, b) => b.score - a.score);

  const selected = [];
  const familyCounts = new Map();
  for (const entry of ranked) {
    const maxForFamily = entry.family === "sponsor-cross-chain" ? 3 : 2;
    if ((familyCounts.get(entry.family) ?? 0) >= maxForFamily) continue;
    selected.push(entry.idea);
    familyCounts.set(entry.family, (familyCounts.get(entry.family) ?? 0) + 1);
    if (selected.length >= limit) break;
  }

  if (selected.length < limit) {
    for (const entry of ranked) {
      if (selected.includes(entry.idea)) continue;
      selected.push(entry.idea);
      if (selected.length >= limit) break;
    }
  }

  return selected;
}

function familyKey(idea) {
  const text = `${idea.title} ${idea.oneLiner} ${idea.targetTrack} ${idea.whyThisCouldWin}`.toLowerCase();
  if (/7702|checkout|payment|paylink|split/.test(text)) return "wallet-payment";
  if (/privacy|private|stealth|dox|world id|proof/.test(text)) return "privacy-identity";
  if (/bitcoin|btc|hashlock|htlc/.test(text)) return "btc-atomic";
  if (/prediction|market|odds|forecast/.test(text)) return "prediction-market";
  if (/ai|agent|copilot|advisor/.test(text)) return "ai-agent";
  if (/limit order|lop|twap|stop-loss|hook/.test(text)) return "limit-order";
  if (/fusion|cross-chain|bridge|sui|near|aptos|tron|starknet|cardano|ton|icp|monad/.test(text)) return "sponsor-cross-chain";
  if (/sms|mobile|local|currency|exchange|twd/.test(text)) return "local-mobile";
  return "other";
}

function printEnsemble(result) {
  console.log(`\n# ${result.hackathon}`);
  console.log(`HIT ${result.hits}/5 | NEAR ${result.near}/5 | MISS ${result.miss}/5`);
  for (const [index, row] of result.results.entries()) {
    console.log(`${index + 1}. ${row.idea.title}`);
    console.log(`   => ${row.best.classification} (${row.best.total}/15) vs ${row.best.actual}`);
    console.log(`   ${row.best.reason}`);
  }
}

const fixtures = FIXTURES.filter((fixture) => !fixture.pendingWinnerData);
printDevSetWarning(fixtures);
const allResults = [];

for (const fixture of fixtures) {
  const generated = [];
  for (const strategyId of strategyIds) {
    const strategy = STRATEGIES[strategyId];
    if (!strategy) {
      console.error(`Unknown strategy: ${strategyId}`);
      process.exit(1);
    }
    const ideas = await generateIdeas(fixture, strategy);
    generated.push(...ideas.map((idea) => ({ ...idea, generatedBy: strategyId })));
  }

  const selected = selectTopIdeas(fixture, generated, 5);
  const result = strictEvaluate(fixture, selected);
  result.strategyId = "ensemble";
  result.strategyName = `Ensemble: ${strategyIds.join(", ")}`;
  result.generatedIdeaCount = generated.length;
  result.selectedIdeaCount = selected.length;
  allResults.push(result);
  printEnsemble(result);
}

const hits = allResults.reduce((sum, result) => sum + result.hits, 0);
const near = allResults.reduce((sum, result) => sum + result.near, 0);
const miss = allResults.reduce((sum, result) => sum + result.miss, 0);
const score = hits * 2 + near;

console.log("\n# Strict ensemble summary");
console.log(`Strategies: ${strategyIds.join(", ")}`);
console.log(`HIT ${hits}/15 | NEAR ${near}/15 | MISS ${miss}/15 | SCORE ${score}`);
const baseline = strictNoModelBaseline(fixtures);
console.log(`No-model baseline: HIT ${baseline.hits}/15 | NEAR ${baseline.near}/15 | MISS ${baseline.miss}/15 | SCORE ${baseline.score}`);

fs.mkdirSync("docs/generated", { recursive: true });
fs.writeFileSync(
  "docs/generated/strict-ensemble-eval.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      strategies: strategyIds,
      hits,
      near,
      miss,
      score,
      split: "dev",
      noModelBaseline: { hits: baseline.hits, near: baseline.near, miss: baseline.miss, score: baseline.score },
      results: allResults,
    },
    null,
    2,
  ),
);
