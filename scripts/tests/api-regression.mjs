import assert from "node:assert/strict";

const baseUrl = process.env.JUDGESWARM_BASE_URL || "http://localhost:3000";

async function getJson(path) {
  const response = await fetch(`${baseUrl}${path}`);
  const json = await response.json();
  assert.equal(response.ok, true, `${path} failed: ${JSON.stringify(json)}`);
  return json;
}

async function postJson(path, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  assert.equal(response.ok, true, `${path} failed: ${JSON.stringify(json)}`);
  return json;
}

const radar = await postJson("/api/radar", {
  smokeMode: true,
  builderProfile: "API regression smoke",
  hackathonContext: "No model calls",
  focusChains: ["Solana"],
  customSources: [],
  maxSources: 8,
});

assert.equal(Array.isArray(radar.ideas), true);
assert.equal(radar.ideas.length, 3);
assert.equal(radar.environment.judgeMode, "local");
assert.equal(radar.ideas[0].ideaType, "problem-derived");
assert.match(radar.ideas[0].originProblem, /transaction failures/i);

const runs = await getJson("/api/runs");
assert.equal(Array.isArray(runs.runs), true);

const knowledge = await getJson("/api/knowledge/stats");
assert.equal(Array.isArray(knowledge.stats), true);

const hackathons = await getJson("/api/hackathons");
assert.equal(Array.isArray(hackathons.hackathons), true);

const bounties = await getJson("/api/bounties");
assert.equal(Array.isArray(bounties.bounties), true);

const problems = await getJson("/api/problems");
assert.equal(Array.isArray(problems.problems), true);

const winners = await getJson("/api/winners");
assert.equal(Array.isArray(winners.patterns), true);

const sponsors = await getJson("/api/sponsors");
assert.equal(Array.isArray(sponsors.sponsors), true);

console.log(
  JSON.stringify(
    {
      radarIdeas: radar.ideas.length,
      runs: runs.runs.length,
      knowledgeChains: knowledge.stats.length,
      hackathons: hackathons.hackathons.length,
      bounties: bounties.bounties.length,
      problems: problems.problems.length,
      winnerPatterns: winners.patterns.length,
      sponsors: sponsors.sponsors.length,
    },
    null,
    2,
  ),
);
