import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { persistRadarResultToDatabase } from "./database";
import { getRealEnv } from "./env";
import type { RadarResult } from "./types";

/**
 * Where local run memory is written. Vercel's project folder is read-only, so deployed
 * runs use the temp dir (ephemeral). Override with JUDGESWARM_MEMORY_DIR.
 */
function getMemoryDir(): string {
  const configured = getRealEnv("JUDGESWARM_MEMORY_DIR");
  if (configured) return path.resolve(configured);
  if (process.env.VERCEL === "1") return path.join(os.tmpdir(), "judgeswarm");
  return path.join(process.cwd(), ".judgeswarm");
}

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

export async function persistRadarResult(result: RadarResult): Promise<string[]> {
  const warnings: string[] = [];

  try {
    await persistRadarResultToDisk(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown file system error";
    warnings.push(`Local run memory could not be saved: ${message}`);
  }

  try {
    await persistRadarResultToDatabase(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown database persistence error";
    warnings.push(`DATABASE_URL is set but Neon/Postgres persistence failed: ${message}`);
  }

  return warnings;
}

async function persistRadarResultToDisk(result: RadarResult): Promise<void> {
  const memoryDir = getMemoryDir();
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
