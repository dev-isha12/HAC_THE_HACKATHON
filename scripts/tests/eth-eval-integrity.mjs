import assert from "node:assert/strict";
import { FIXTURES } from "../evaluate-past-hackathon.mjs";

for (const fixture of FIXTURES) {
  if (fixture.pendingWinnerData) continue;

  assert.ok(fixture.id, "fixture id required");
  assert.ok(["dev", "test"].includes(fixture.split), `${fixture.id}: split must be "dev" or "test"`);
  if (fixture.split === "test") {
    assert.ok(new Date(fixture.cutoffDate) > new Date("2025-12-01"), `${fixture.id}: test fixtures must be after the generator model's knowledge cutoff (2025-12-01)`);
  }
  assert.ok(fixture.name, `${fixture.id}: name required`);
  assert.ok(fixture.cutoffDate, `${fixture.id}: cutoffDate required`);
  assert.ok(Array.isArray(fixture.actualWinners), `${fixture.id}: actualWinners must be array`);
  assert.ok(fixture.actualWinners.length > 0, `${fixture.id}: actualWinners required for scored fixture`);
  assert.ok(Array.isArray(fixture.bountyTracksBefore), `${fixture.id}: bountyTracksBefore must be array`);
  assert.ok(Array.isArray(fixture.knownContextBefore), `${fixture.id}: knownContextBefore must be array`);

  const cutoff = new Date(fixture.cutoffDate);
  assert.ok(!Number.isNaN(cutoff.getTime()), `${fixture.id}: cutoffDate must parse`);

  for (const track of fixture.bountyTracksBefore) {
    assert.ok(track.trackName, `${fixture.id}: bounty track name required`);
    assert.ok(track.requiredPrimitive, `${fixture.id}: bounty requiredPrimitive required`);
    assert.ok(track.judgingText, `${fixture.id}: bounty judgingText required`);
    if (track.sourceDate) {
      const sourceDate = new Date(track.sourceDate);
      assert.ok(!Number.isNaN(sourceDate.getTime()), `${fixture.id}: sourceDate must parse`);
      assert.ok(sourceDate <= cutoff, `${fixture.id}: bounty sourceDate after cutoff: ${track.trackName}`);
    }
  }

  for (const context of fixture.knownContextBefore) {
    assert.equal(typeof context, "string", `${fixture.id}: context entries must be strings`);
    assert.ok(!containsFutureWinnerLeak(context, fixture.actualWinners), `${fixture.id}: context leaks actual winner: ${context}`);
  }
}

console.log("eth eval integrity checks passed");

function containsFutureWinnerLeak(context, winners) {
  const lower = context.toLowerCase();
  return winners.some((winner) => {
    const name = String(winner).split("—")[0]?.trim().toLowerCase();
    return name && name.length > 3 && lower.includes(name);
  });
}
