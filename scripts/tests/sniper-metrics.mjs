// Tests for scripts/sniper/metrics.mjs with hand-computed answers.
//   node scripts/tests/sniper-metrics.mjs
import assert from "node:assert/strict";
import {
  auc,
  bootstrapInterval,
  brierScore,
  calibration,
  createRng,
  descriptionLengthBaseline,
  groupedAuc,
  lift,
  passesGate,
  precisionAtK,
  randomBaseline,
  sponsorCountBaseline,
} from "../sniper/metrics.mjs";

const close = (actual, expected, tolerance = 1e-9, message = "") =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${expected}, got ${actual}`);
const items = (scores, labels) => scores.map((score, index) => ({ score, label: Boolean(labels[index]) }));

// ---- AUC
// Positives 0.35, 0.8; negatives 0.1, 0.4. Pairs won: 0.35>0.1, 0.8>0.1, 0.8>0.4 -> 3 of 4.
close(auc(items([0.1, 0.4, 0.35, 0.8], [0, 0, 1, 1])), 0.75, 1e-12, "hand AUC");
close(auc(items([1, 2, 3, 4], [0, 0, 1, 1])), 1, 1e-12, "perfect AUC");
close(auc(items([4, 3, 2, 1], [0, 0, 1, 1])), 0, 1e-12, "reversed AUC");
close(auc(items([5, 5, 5, 5], [0, 1, 0, 1])), 0.5, 1e-12, "all ties");
// Positive 0.5 vs negatives 0.5 (tie = half) and 0.2 (win) -> 1.5 / 2.
close(auc(items([0.5, 0.5, 0.2], [1, 0, 0])), 0.75, 1e-12, "tie counted as half");
assert.equal(auc(items([1, 2], [1, 1])), null, "no negatives");
assert.equal(auc(items([1, 2], [0, 0])), null, "no positives");

// Matches brute-force pair counting on random data with many ties.
{
  const random = createRng(42);
  const data = Array.from({ length: 300 }, () => ({ score: Math.round(random() * 10), label: random() < 0.3 }));
  let wins = 0;
  let pairs = 0;
  for (const p of data.filter((d) => d.label)) {
    for (const n of data.filter((d) => !d.label)) {
      pairs += 1;
      wins += p.score > n.score ? 1 : p.score === n.score ? 0.5 : 0;
    }
  }
  close(auc(data), wins / pairs, 1e-12, "AUC vs brute force");
}

// ---- grouped AUC: A perfect (1 pos x 1 neg, weight 1), B reversed (1 pos x 3 neg, weight 3),
// C has no positives (ignored) -> (1*1 + 0*3) / 4 = 0.25.
close(
  groupedAuc([items([1, 2], [0, 1]), items([1, 9, 8, 7], [1, 0, 0, 0]), items([1, 2, 3], [0, 0, 0])]),
  0.25,
  1e-12,
  "grouped AUC",
);
assert.equal(groupedAuc([items([1, 2], [0, 0])]), null, "grouped AUC with no usable group");

// ---- precision@k
const ranked = items([0.9, 0.8, 0.1, 0.5], [1, 0, 1, 0]);
close(precisionAtK(ranked, 1), 1, 1e-12, "p@1");
close(precisionAtK(ranked, 2), 0.5, 1e-12, "p@2");
close(precisionAtK(ranked, 3), 1 / 3, 1e-12, "p@3");
close(precisionAtK(ranked, 10), 0.5, 1e-12, "p@k larger than list");

// ---- bootstrap
{
  const perfect = Array.from({ length: 12 }, () => items([1, 2, 3], [0, 0, 1]));
  const interval = bootstrapInterval(perfect, groupedAuc, { iterations: 500, seed: 3 });
  assert.equal(interval.estimate, 1);
  assert.equal(interval.low, 1);
  assert.equal(interval.high, 1);

  const random = createRng(7);
  const noisy = Array.from({ length: 30 }, () =>
    Array.from({ length: 20 }, () => {
      const label = random() < 0.15;
      return { label, score: random() + (label ? 0.35 : 0) };
    }),
  );
  const a = bootstrapInterval(noisy, groupedAuc, { iterations: 800, seed: 11 });
  const b = bootstrapInterval(noisy, groupedAuc, { iterations: 800, seed: 11 });
  assert.deepEqual(a, b, "same seed -> same interval");
  assert.ok(a.low <= a.estimate && a.estimate <= a.high, "estimate inside its interval");
  assert.ok(a.low > 0.5, `a real signal should clear 0.5 (low=${a.low})`);

  const few = bootstrapInterval(noisy.slice(0, 5), groupedAuc, { iterations: 800, seed: 11 });
  assert.ok(few.high - few.low > a.high - a.low, "fewer groups -> wider range");
}

// ---- Brier and calibration
close(brierScore([{ probability: 0.2, label: false }, { probability: 0.8, label: true }]), 0.04, 1e-12, "brier");
{
  const calibrated = Array.from({ length: 1000 }, (_, index) => ({ probability: 0.25, label: index < 250 }));
  const result = calibration(calibrated, 10);
  const bin = result.bins[2];
  assert.equal(bin.count, 1000);
  close(bin.meanPredicted, 0.25, 1e-12, "bin mean");
  close(bin.observedRate, 0.25, 1e-12, "bin observed");
  close(result.expectedCalibrationError, 0, 1e-12, "ECE when calibrated");

  const overconfident = Array.from({ length: 100 }, (_, index) => ({ probability: 0.9, label: index < 50 }));
  close(calibration(overconfident).expectedCalibrationError, 0.4, 1e-12, "ECE when overconfident");
  const edge = calibration([{ probability: 1, label: true }, { probability: 0, label: false }]);
  assert.equal(edge.bins[9].count, 1, "p=1 lands in the last bin");
  assert.equal(edge.bins[0].count, 1, "p=0 lands in the first bin");
}

// ---- lift: neighbours won 4 of 20 (20%) vs base rate 10 of 200 (5%) -> 4x.
{
  const selected = Array.from({ length: 20 }, (_, index) => ({ label: index < 4 }));
  const population = Array.from({ length: 200 }, (_, index) => ({ label: index < 10 }));
  close(lift(selected, population), 4, 1e-12, "lift");
  assert.equal(lift(selected, population.map(() => ({ label: false }))), null, "lift with zero base rate");
}

// ---- baselines
{
  const submissions = [
    { sponsorsUsed: ["A", "B", "B"], description: "abc", howItsMade: "de" },
    { sponsorsUsed: [], description: "", howItsMade: "" },
  ];
  assert.deepEqual(sponsorCountBaseline(submissions), [2, 0]);
  assert.deepEqual(descriptionLengthBaseline(submissions), [6, 0]);
  assert.deepEqual(randomBaseline(submissions, 5), randomBaseline(submissions, 5), "random baseline is seeded");

  const random = createRng(99);
  const labels = Array.from({ length: 5000 }, () => random() < 0.1);
  const scores = randomBaseline(labels, 123);
  const value = auc(labels.map((label, index) => ({ label, score: scores[index] })));
  assert.ok(Math.abs(value - 0.5) < 0.04, `random baseline AUC should be about 0.5 (got ${value})`);
}

// ---- gate
assert.equal(passesGate({ low: 0.62 }, 0.6), true);
assert.equal(passesGate({ low: 0.58 }, 0.6), false);
assert.equal(passesGate({ low: null }, 0.6), false);
assert.equal(passesGate({ low: 0.7 }, null), false);

console.log("sniper metrics tests passed");
