import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { RadarResult } from "./types";

const MEMORY_DIR = ".judgeswarm";

type MemoryIndex = {
  updatedAt: string;
  runs: Array<{
    runId: string;
    createdAt: string;
    recommendedIdeaId: string | null;
    recommendedIdeaTitle: string | null;
    topScore: number | null;
    warnings: string[];
  }>;
  rejectedIdeas: Array<{
    title: string;
    reason: string;
    runId: string;
    createdAt: string;
  }>;
};

export async function persistRadarResult(result: RadarResult): Promise<void> {
  const root = process.cwd();
  const memoryDir = path.join(root, MEMORY_DIR);
  const runsDir = path.join(memoryDir, "runs");
  await mkdir(runsDir, { recursive: true });

  await writeFile(path.join(runsDir, `${result.runId}.json`), JSON.stringify(result, null, 2), "utf8");

  const indexPath = path.join(memoryDir, "memory.json");
  const index = await readMemoryIndex(indexPath);
  const recommended = result.ideas.find((idea) => idea.id === result.recommendedIdeaId) ?? null;
  const rejected = result.ideas
    .filter((idea) => idea.verdict === "kill" || idea.score < 45)
    .slice(0, 5)
    .map((idea) => ({
      title: idea.title,
      reason: idea.whyShouldNotWin[0] ?? idea.brutalJudgeObjection,
      runId: result.runId,
      createdAt: result.createdAt,
    }));

  const next: MemoryIndex = {
    updatedAt: new Date().toISOString(),
    runs: [
      {
        runId: result.runId,
        createdAt: result.createdAt,
        recommendedIdeaId: result.recommendedIdeaId,
        recommendedIdeaTitle: recommended?.title ?? null,
        topScore: recommended?.score ?? null,
        warnings: result.warnings,
      },
      ...index.runs,
    ].slice(0, 50),
    rejectedIdeas: [...rejected, ...index.rejectedIdeas].slice(0, 100),
  };

  await writeFile(indexPath, JSON.stringify(next, null, 2), "utf8");
}

async function readMemoryIndex(indexPath: string): Promise<MemoryIndex> {
  try {
    const text = await readFile(indexPath, "utf8");
    return JSON.parse(text) as MemoryIndex;
  } catch {
    return {
      updatedAt: new Date().toISOString(),
      runs: [],
      rejectedIdeas: [],
    };
  }
}
