import fs from "node:fs";
import { FIXTURES, STRATEGIES, generateIdeas, noModelBaselineIdeas, printDevSetWarning, similarity } from "./evaluate-past-hackathon.mjs";

export { scorePair, strictEvaluate, strictNoModelBaseline };

function strictNoModelBaseline(fixtures) {
  const results = fixtures.map((fixture) => strictEvaluate(fixture, noModelBaselineIdeas(fixture)));
  const hits = results.reduce((sum, result) => sum + result.hits, 0);
  const near = results.reduce((sum, result) => sum + result.near, 0);
  const miss = results.reduce((sum, result) => sum + result.miss, 0);
  return { hits, near, miss, score: hits * 2 + near, results };
}

function scorePair(idea, actual) {
  const ideaText = `${idea.title} ${idea.oneLiner} ${idea.targetTrack} ${idea.whyThisCouldWin}`.toLowerCase();
  const actualText = actual.toLowerCase();

  const trackFit = scoreKeywords(ideaText, actualText, [
    ["cross-chain", "bridge", "swap", "atomic", "interop", "fusion"],
    ["limit", "order", "hook", "predicate", "twap", "stop-loss"],
    ["payment", "checkout", "pay", "sms", "venmo", "stablecoin"],
    ["privacy", "stealth", "dox", "private", "identity", "poap"],
    ["prediction", "market", "trading", "game"],
    ["agent", "ai", "defi", "advisor", "copilot"],
    ["p2p", "local", "currency", "exchange"],
    ["sms", "crypto", "transfer"],
  ], 3);

  const sponsorPrimitive = scoreKeywords(ideaText, actualText, [
    ["1inch", "fusion", "fusion+", "1inch fusion", "cross-chain swap"],
    ["limit order", "limit order protocol", "lop", "predicate", "hook"],
    ["world", "world id", "proof-of-personhood"],
    ["uniswap", "amm", "v4", "hook"],
    ["eip-7702", "7702", "wallet"],
    ["bitcoin", "btc", "htlc", "hashlock"],
    ["sui", "aptos", "near", "tron", "starknet", "cardano", "ton", "icp", "monad"],
  ], 3);

  const mechanism = scoreKeywords(ideaText, actualText, [
    ["escrow", "hashlock", "timelock", "atomic", "atomic swap"],
    ["router", "routing", "resolver", "adapter", "implementation", "integration", "module", "kit"],
    ["browser", "session", "wallet"],
    ["sms", "mobile", "transfer", "paylink"],
    ["p2p", "local", "currency", "exchange", "fx"],
    ["appraisal", "consensus", "multi-agent"],
    ["market maker", "amm", "liquidity"],
    ["ai", "agent", "defi", "advisor", "wealth", "portfolio"],
    ["prediction", "market", "forecast", "odds"],
    ["dox", "doxxing", "exposure", "privacy"],
    ["extension", "hook", "predicate", "interaction", "order"],
  ], 3);

  const demoArchetype = scoreKeywords(ideaText, actualText, [
    ["checkout", "merchant", "pay"],
    ["game", "fighter", "arena", "trading"],
    ["wallet", "browser", "session"],
    ["dashboard", "advisor", "copilot", "agent"],
    ["exchange", "swap", "bridge", "adapter", "implementation", "integration"],
    ["prediction", "market", "odds"],
    ["sms", "transfer", "mobile"],
    ["p2p", "local", "exchange"],
    ["limit order", "extension", "hook"],
    ["limit order", "protocol", "extension"],
    ["privacy", "dox", "exposure"],
  ], 2);

  const timingNarrative = scoreKeywords(ideaText, actualText, [
    ["ai", "agent"],
    ["privacy", "dox", "stealth"],
    ["eip-7702", "wallet"],
    ["prediction", "market"],
    ["local", "currency", "payment"],
    ["cross-chain", "bitcoin", "evm"],
  ], 2);

  const specificity = specificityScore(ideaText, actualText);
  const exactArchetype = exactArchetypeBonus(ideaText, actualText);

  const lexical = similarity(ideaText, actualText);
  const total = Math.min(15, trackFit + sponsorPrimitive + mechanism + demoArchetype + timingNarrative + specificity + exactArchetype);
  const classification = total >= 12 ? "HIT" : total >= 8 ? "NEAR" : "MISS";

  return {
    total,
    classification,
    lexical,
    dimensions: {
      trackFit,
      sponsorPrimitive,
      mechanism,
      demoArchetype,
      timingNarrative,
      specificity,
      exactArchetype,
    },
    reason: explainScore({ trackFit, sponsorPrimitive, mechanism, demoArchetype, timingNarrative, specificity, exactArchetype, lexical }),
  };
}

function scoreKeywords(ideaText, actualText, groups, max) {
  let best = 0;
  for (const group of groups) {
    const ideaHits = group.filter((term) => ideaText.includes(term)).length;
    const actualHits = group.filter((term) => actualText.includes(term)).length;
    if (ideaHits && actualHits) best = Math.max(best, Math.min(max, Math.min(ideaHits, actualHits)));
  }
  return best;
}

function specificityScore(ideaText, actualText) {
  const specificTerms = [
    "1inch",
    "fusion+",
    "sui",
    "aptos",
    "near",
    "tron",
    "bitcoin",
    "starknet",
    "tezos",
    "cardano",
    "ton",
    "icp",
    "monad",
    "eip-7702",
    "fusion+",
    "world id",
    "privacy pools",
    "stealth",
    "sms",
    "p2p",
    "dox",
    "doxxing",
    "prediction market",
    "local currency",
    "crypto transfer",
    "ai defi",
  ];
  let score = 0;
  for (const term of specificTerms) {
    if (ideaText.includes(term) && actualText.includes(term)) score += 1;
  }
  return Math.min(2, score);
}

function exactArchetypeBonus(ideaText, actualText) {
  const pairs = [
    ["limit order", "extension"],
    ["ai", "defi", "agent"],
    ["p2p", "local", "currency", "exchange"],
    ["sms", "crypto", "transfer"],
    ["prediction", "market"],
    ["dox", "exposure"],
    ["doxxing", "exposure"],
    ["private", "browser", "wallet"],
    ["private", "browsing", "wallet"],
    ["erc20", "payment", "metadata"],
    ["bitcoin", "evm", "atomic"],
  ];
  let bonus = 0;
  for (const terms of pairs) {
    const ideaHas = terms.every((term) => ideaText.includes(term));
    const actualHas = terms.every((term) => actualText.includes(term));
    if (ideaHas && actualHas) bonus += 3;
  }
  return Math.min(4, bonus);
}

function explainScore(dimensions) {
  const wins = Object.entries(dimensions)
    .filter(([key, value]) => key !== "lexical" && value > 0)
    .map(([key, value]) => `${key}+${value}`);
  return wins.length ? wins.join(", ") : `weak match; lexical=${dimensions.lexical.toFixed(2)}`;
}

function strictEvaluate(fixture, ideas) {
  const results = ideas.map((idea) => {
    const scored = fixture.actualWinners
      .map((actual) => ({ actual, ...scorePair(idea, actual) }))
      .sort((a, b) => b.total - a.total || b.lexical - a.lexical);
    return {
      idea,
      best: scored[0] ?? {
        actual: "none",
        total: 0,
        classification: "MISS",
        dimensions: {},
        reason: "no actual winners",
      },
    };
  });

  return {
    fixture: fixture.id,
    hackathon: fixture.name,
    hits: results.filter((result) => result.best.classification === "HIT").length,
    near: results.filter((result) => result.best.classification === "NEAR").length,
    miss: results.filter((result) => result.best.classification === "MISS").length,
    results,
  };
}

function printStrict(result) {
  console.log(`\n# ${result.hackathon}`);
  console.log(`HIT ${result.hits}/5 | NEAR ${result.near}/5 | MISS ${result.miss}/5`);
  for (const [index, row] of result.results.entries()) {
    console.log(`${index + 1}. ${row.idea.title}`);
    console.log(`   => ${row.best.classification} (${row.best.total}/15) vs ${row.best.actual}`);
    console.log(`   ${row.best.reason}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const fixtures = FIXTURES.filter((fixture) => !fixture.pendingWinnerData);
  printDevSetWarning(fixtures);

  if (process.argv[2] === "--baseline-only") {
    const baseline = strictNoModelBaseline(fixtures);
    for (const result of baseline.results) printStrict(result);
    console.log("\n# No-model baseline (no API calls)");
    console.log(`HIT ${baseline.hits}/15 | NEAR ${baseline.near}/15 | MISS ${baseline.miss}/15 | SCORE ${baseline.score}`);
    process.exit(0);
  }

  const strategyId = process.argv[2] || "sponsorLiteral";
  const strategy = STRATEGIES[strategyId] ?? STRATEGIES.sponsorLiteral;

  const strictResults = [];
  for (const fixture of fixtures) {
    const ideas = await generateIdeas(fixture, strategy);
    const result = strictEvaluate(fixture, ideas);
    strictResults.push(result);
    printStrict(result);
  }

  const hits = strictResults.reduce((sum, result) => sum + result.hits, 0);
  const near = strictResults.reduce((sum, result) => sum + result.near, 0);
  const miss = strictResults.reduce((sum, result) => sum + result.miss, 0);
  const score = hits * 2 + near;

  const baseline = strictNoModelBaseline(fixtures);

  console.log("\n# Strict summary");
  console.log(`Strategy: ${strategy.name}`);
  console.log(`HIT ${hits}/15 | NEAR ${near}/15 | MISS ${miss}/15 | SCORE ${score}`);
  console.log(`No-model baseline: HIT ${baseline.hits}/15 | NEAR ${baseline.near}/15 | MISS ${baseline.miss}/15 | SCORE ${baseline.score}`);

  fs.mkdirSync("docs/generated", { recursive: true });
  fs.writeFileSync(
    "docs/generated/strict-eval.json",
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        strategyId,
        strategyName: strategy.name,
        hits,
        near,
        miss,
        score,
        split: "dev",
        noModelBaseline: { hits: baseline.hits, near: baseline.near, miss: baseline.miss, score: baseline.score },
        results: strictResults,
      },
      null,
      2,
    ),
  );
}
