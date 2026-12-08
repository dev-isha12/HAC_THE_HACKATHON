// Evaluation metrics for the sniper (Phase 4 judge test, Phase 6 generator test).
// Plain Node, no dependencies, deterministic given a seed.

/** Seeded PRNG (mulberry32). Same seed -> same sequence. */
export function createRng(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * ROC AUC via the Mann-Whitney U statistic, ties counted as half.
 * = probability a random positive scores above a random negative.
 * Returns null when there are no positives or no negatives.
 */
export function auc(items) {
  const positives = items.filter((item) => item.label).length;
  const negatives = items.length - positives;
  if (!positives || !negatives) return null;

  const sorted = [...items].sort((a, b) => a.score - b.score);
  let rankSumPositives = 0;
  let index = 0;
  while (index < sorted.length) {
    let end = index;
    while (end + 1 < sorted.length && sorted[end + 1].score === sorted[index].score) end += 1;
    const averageRank = (index + end) / 2 + 1; // ranks are 1-based
    for (let k = index; k <= end; k += 1) if (sorted[k].label) rankSumPositives += averageRank;
    index = end + 1;
  }
  const u = rankSumPositives - (positives * (positives + 1)) / 2;
  return u / (positives * negatives);
}

/**
 * AUC pooled across groups (e.g. one group per track): only compares a positive and a
 * negative from the SAME group, so tracks with different score scales don't mix.
 * Returns null if no group has both a positive and a negative.
 */
export function groupedAuc(groups) {
  let weightedSum = 0;
  let pairs = 0;
  for (const items of groups) {
    const value = auc(items);
    if (value == null) continue;
    const positives = items.filter((item) => item.label).length;
    const weight = positives * (items.length - positives);
    weightedSum += value * weight;
    pairs += weight;
  }
  return pairs ? weightedSum / pairs : null;
}

/** Share of the top-k scored items that are positive. Ties broken by input order. */
export function precisionAtK(items, k) {
  if (!items.length || k <= 0) return null;
  const top = [...items]
    .map((item, index) => ({ ...item, index }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, k);
  return top.filter((item) => item.label).length / top.length;
}

/**
 * Cluster bootstrap: resamples whole groups (tracks or events) with replacement, so the
 * range reflects how few independent groups there are, not how many rows.
 * statistic(groups) -> number | null. Resamples that return null are skipped.
 * Returns { estimate, low, high, samples } for a (1 - alpha) percentile interval.
 */
export function bootstrapInterval(groups, statistic, { iterations = 2000, alpha = 0.05, seed = 1 } = {}) {
  const estimate = statistic(groups);
  if (!groups.length || estimate == null) return { estimate, low: null, high: null, samples: 0 };

  const random = createRng(seed);
  const values = [];
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const resample = Array.from({ length: groups.length }, () => groups[Math.floor(random() * groups.length)]);
    const value = statistic(resample);
    if (value != null && Number.isFinite(value)) values.push(value);
  }
  if (!values.length) return { estimate, low: null, high: null, samples: 0 };
  values.sort((a, b) => a - b);
  return {
    estimate,
    low: quantile(values, alpha / 2),
    high: quantile(values, 1 - alpha / 2),
    samples: values.length,
  };
}

/** Linear-interpolated quantile of a sorted array. */
export function quantile(sorted, q) {
  if (!sorted.length) return null;
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

/** Mean squared error between predicted probability and outcome (0 = perfect). */
export function brierScore(items) {
  if (!items.length) return null;
  return items.reduce((sum, item) => sum + (item.probability - (item.label ? 1 : 0)) ** 2, 0) / items.length;
}

/**
 * Calibration table: equal-width probability bins with mean prediction vs observed rate,
 * plus expected calibration error (count-weighted mean gap).
 */
export function calibration(items, bins = 10) {
  const table = Array.from({ length: bins }, (_, index) => ({
    low: index / bins,
    high: (index + 1) / bins,
    count: 0,
    meanPredicted: 0,
    observedRate: 0,
  }));
  for (const item of items) {
    const index = Math.min(bins - 1, Math.max(0, Math.floor(item.probability * bins)));
    const bin = table[index];
    bin.count += 1;
    bin.meanPredicted += item.probability;
    bin.observedRate += item.label ? 1 : 0;
  }
  let gapSum = 0;
  for (const bin of table) {
    if (!bin.count) continue;
    bin.meanPredicted /= bin.count;
    bin.observedRate /= bin.count;
    gapSum += bin.count * Math.abs(bin.meanPredicted - bin.observedRate);
  }
  return { bins: table, expectedCalibrationError: items.length ? gapSum / items.length : null };
}

/**
 * Lift: how much more often the selected items won than the base rate.
 * e.g. neighbours of generated ideas won 4 of 20 (20%) where the event base rate is 5% -> lift 4.
 */
export function lift(selected, population) {
  const selectedRate = rate(selected);
  const baseRate = rate(population);
  if (selectedRate == null || !baseRate) return null;
  return selectedRate / baseRate;
}

function rate(items) {
  if (!items.length) return null;
  return items.filter((item) => item.label).length / items.length;
}

// ---- Baseline scorers. Each takes submissions and returns a score per submission.

/** Random order. Expected AUC 0.5. */
export function randomBaseline(submissions, seed = 1) {
  const random = createRng(seed);
  return submissions.map(() => random());
}

/** Number of distinct sponsor technologies the project lists. */
export function sponsorCountBaseline(submissions) {
  return submissions.map((submission) => new Set(submission.sponsorsUsed ?? []).size);
}

/** Total length of the project's write-up (description + how it's made). Measures polish, not ideas. */
export function descriptionLengthBaseline(submissions) {
  return submissions.map((submission) => `${submission.description ?? ""} ${submission.howItsMade ?? ""}`.trim().length);
}

/**
 * Gate rule from docs/sniper-plan.md: a stage passes only if the LOW end of its
 * confidence range beats the baseline's point estimate.
 */
export function passesGate(interval, baselineEstimate) {
  return interval?.low != null && baselineEstimate != null && interval.low > baselineEstimate;
}
