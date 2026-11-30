import type { RadarMemoryContext } from "./types";

type SelectedProblem = {
  chain: string;
  problem: string;
  severity: string;
  evidenceCount: number;
  hackathonAngle: string;
  exampleUrls: string[];
  pairedHackathon: string;
};

export type IdeaPlan = {
  selectedProblems: SelectedProblem[];
  wildcardGuidance: string;
};

export function buildIdeaPlan(memory: RadarMemoryContext, focusChains: string[]): IdeaPlan {
  const wantedChains = new Set(focusChains.map((chain) => chain.toLowerCase()));
  const filteredProblems = memory.minedProblems
    .filter((problem) => !wantedChains.size || wantedChains.has(problem.chain.toLowerCase()))
    .sort((a, b) => problemScore(b) - problemScore(a));

  const fallbackProblems = memory.minedProblems.sort((a, b) => problemScore(b) - problemScore(a));
  const selected = uniqueByProblem(filteredProblems.length ? filteredProblems : fallbackProblems).slice(0, 3);

  return {
    selectedProblems: selected.map((problem) => ({
      ...problem,
      pairedHackathon: findBestHackathonForProblem(problem.chain, memory),
    })),
    wildcardGuidance:
      "The wildcard idea must use a fresh source/knowledge signal, not a generic AI wrapper, not a renamed rejected idea, and not one of the selected problems.",
  };
}

export function formatIdeaPlan(plan: IdeaPlan): string {
  if (!plan.selectedProblems.length) {
    return [
      "No mined problem clusters are available yet.",
      "Fallback: generate 3 ideas from chain knowledge and active hackathons, but mark evidenceStrength honestly.",
    ].join("\n");
  }

  return [
    "Problem-first generation plan:",
    "Generate exactly 3 ideas as follows:",
    "- Idea 1: solve Problem 1",
    "- Idea 2: solve Problem 2",
    "- Idea 3: solve Problem 3",
    "No generic wildcard unless there are fewer than 3 mined problems.",
    "",
    ...plan.selectedProblems.map((problem, index) =>
      [
        `Problem ${index + 1}:`,
        `chain: ${problem.chain}`,
        `problem: ${problem.problem}`,
        `severity: ${problem.severity}`,
        `evidenceCount: ${problem.evidenceCount}`,
        `hackathonAngle: ${problem.hackathonAngle}`,
        `pairedHackathon: ${problem.pairedHackathon}`,
        `exampleEvidence: ${problem.exampleUrls.slice(0, 3).join(", ") || "none"}`,
      ].join("\n"),
    ),
    "",
    `Wildcard rule: ${plan.wildcardGuidance}`,
  ].join("\n");
}

function problemScore(problem: RadarMemoryContext["minedProblems"][number]): number {
  const severity = problem.severity === "high" ? 40 : problem.severity === "medium" ? 24 : 10;
  return severity + Math.min(40, problem.evidenceCount * 2);
}

function findBestHackathonForProblem(chain: string, memory: RadarMemoryContext): string {
  const lowerChain = chain.toLowerCase();
  const match =
    memory.activeHackathons.find((hackathon) =>
      `${hackathon.name} ${hackathon.reason} ${hackathon.tags.join(" ")}`.toLowerCase().includes(lowerChain),
    ) ?? memory.activeHackathons[0];
  return match ? `${match.name} (${match.platform}, score ${match.opportunityScore})` : "No active hackathon matched";
}

function uniqueByProblem<T extends { chain: string; problem: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const item of items) {
    const key = `${item.chain}:${item.problem}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}
