// Tests for the sniper dataset validator and loader.
//   node scripts/tests/sniper-dataset.mjs
// Set SNIPER_TEST_DATABASE_URL to also test loading into a throwaway Postgres database.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readEventDataset, validateEventDataset } from "../sniper/dataset.mjs";
import { createPool, loadEventDataset } from "../sniper/load-dataset.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtureDir = path.join(here, "fixtures/sniper/testcon2026");
const base = readEventDataset(fixtureDir);
const clone = () => structuredClone(base);
const errorsOf = (dataset) => validateEventDataset(dataset).errors;
const warningsOf = (dataset) => validateEventDataset(dataset).warnings;

// The fixture itself is valid.
assert.deepEqual(errorsOf(base), [], "fixture should have no errors");

// Each mutation must produce the expected error.
const cases = [
  ["test split before cutoff", (d) => { d.event.startDate = "2025-07-04"; d.event.endDate = "2025-07-06"; }, /before the generator cutoff/],
  ["bad split", (d) => { d.event.split = "holdout"; }, /event.split must be/],
  ["end before start", (d) => { d.event.endDate = "2026-03-01"; }, /endDate is before startDate/],
  ["duplicate track id", (d) => { d.tracks.push(structuredClone(d.tracks[0])); }, /duplicate track id/],
  ["track id without event prefix", (d) => { d.tracks[0].id = "acme:best-hook"; }, /id must start with "testcon2026:"/],
  ["track missing source", (d) => { delete d.tracks[0].source; }, /source is required/],
  ["bad source phase", (d) => { d.tracks[0].source.phase = "during"; }, /source.phase must be one of/],
  ["duplicate submission", (d) => { d.submissions.push(structuredClone(d.submissions[0])); }, /duplicate submission id/],
  ["submission from another event", (d) => { d.submissions[0].eventId = "other"; }, /eventId does not match/],
  ["sponsorsUsed not array", (d) => { d.submissions[0].sponsorsUsed = "Acme"; }, /sponsorsUsed must be an array/],
  ["award for unknown submission", (d) => { d.awards[0].submissionId = "testcon2026:nope"; }, /unknown submissionId/],
  ["award for unknown track", (d) => { d.awards[0].trackId = "testcon2026:nope"; }, /unknown trackId/],
  ["partner prize with no track or sponsor", (d) => { d.awards[0].trackId = null; d.awards[0].sponsor = null; }, /needs a trackId or at least a sponsor/],
  ["bad award kind", (d) => { d.awards[0].kind = "winner"; }, /kind must be one of/],
  ["duplicate finalist", (d) => { d.awards.push(structuredClone(d.awards[2])); }, /duplicate finalist/],
  ["negative amount", (d) => { d.tracks[0].totalUsd = -5; }, /totalUsd must be a number >= 0/],
];
for (const [name, mutate, pattern] of cases) {
  const dataset = clone();
  mutate(dataset);
  const errors = errorsOf(dataset);
  assert.ok(errors.some((error) => pattern.test(error)), `${name}: expected an error matching ${pattern}, got ${JSON.stringify(errors)}`);
}

// Warnings that must not block loading.
const warningCases = [
  ["post-event track text", (d) => { d.tracks[0].source.phase = "post-event"; }, /only post-event text captured/],
  ["low coverage", (d) => { d.event.submissionCount = 40; }, /only 4 of 40 reported submissions/],
  ["places do not add up", (d) => { d.tracks[0].totalUsd = 9999; }, /places add up to \$6000/],
  ["unmatched partner prize", (d) => { d.awards[0].trackId = null; }, /not matched to a track/],
  ["dev split after cutoff", (d) => { d.event.split = "dev"; }, /after the generator cutoff .* marked "dev"/],
];
for (const [name, mutate, pattern] of warningCases) {
  const dataset = clone();
  mutate(dataset);
  assert.deepEqual(errorsOf(dataset), [], `${name}: should not be an error`);
  assert.ok(warningsOf(dataset).some((warning) => pattern.test(warning)), `${name}: expected a warning matching ${pattern}`);
}

let dbChecked = false;
const testDatabaseUrl = process.env.SNIPER_TEST_DATABASE_URL;
if (testDatabaseUrl) {
  const pool = createPool(testDatabaseUrl);
  const client = await pool.connect();
  try {
    await loadEventDataset(client, base);
    await loadEventDataset(client, base); // reload must replace, not duplicate

    const count = async (sql) => Number((await client.query(sql, ["testcon2026"])).rows[0].n);
    assert.equal(await count("select count(*) as n from sniper_events where id = $1"), 1);
    assert.equal(await count("select count(*) as n from sniper_tracks where event_id = $1"), 2);
    assert.equal(await count("select count(*) as n from sniper_submissions where event_id = $1"), 4);
    assert.equal(await count("select count(*) as n from sniper_awards where event_id = $1"), 3);
    // Alpha 2 + Beta 1 + Gamma 1 (lists "Widget Labs" twice, stored once) + Delta 0 = 4.
    assert.equal(
      await count("select count(*) as n from sniper_submission_sponsors s join sniper_submissions m on m.id = s.submission_id where m.event_id = $1"),
      4,
    );

    // A failing load must roll back and keep the previous rows.
    const broken = clone();
    broken.awards.push({ ...structuredClone(base.awards[0]), kind: "not-a-kind" });
    await assert.rejects(() => loadEventDataset(client, broken));
    assert.equal(await count("select count(*) as n from sniper_awards where event_id = $1"), 3);

    await client.query("delete from sniper_events where id = $1", ["testcon2026"]);
    dbChecked = true;
  } finally {
    client.release();
    await pool.end();
  }
}

console.log(`sniper dataset tests passed (${cases.length} error cases, ${warningCases.length} warning cases${dbChecked ? ", database load" : ", database load skipped: set SNIPER_TEST_DATABASE_URL"})`);
