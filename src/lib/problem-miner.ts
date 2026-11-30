import { createHash } from "node:crypto";
import { getRealEnv } from "./env";
import { listTopProblemClusters, persistProblemMiningResult } from "./database";
import { getProblemSourceConfigs } from "./problem-sources";
import type { ChainProblemCluster, ProblemEvidence, ProblemRefreshResult } from "./types";

type ProblemCategory = {
  id: string;
  label: string;
  keywords: string[];
  problem: (chain: string) => string;
  angle: (chain: string) => string;
};

const CATEGORIES: ProblemCategory[] = [
  {
    id: "transaction-debugging",
    label: "Transaction/debugging failures",
    keywords: ["transaction", "revert", "simulation", "failed", "error", "logs", "debug", "anchorerror", "panic"],
    problem: (chain) => `${chain} transaction failures are hard to debug and explain`,
    angle: (chain) => `${chain} transaction failure debugger with source-linked fixes`,
  },
  {
    id: "wallet-onboarding",
    label: "Wallet/onboarding friction",
    keywords: ["wallet", "connect", "signature", "signer", "onboarding", "account", "session", "adapter"],
    problem: (chain) => `${chain} wallet onboarding and signing flows still break for builders/users`,
    angle: (chain) => `${chain} wallet flow verifier and onboarding failure simulator`,
  },
  {
    id: "rpc-performance",
    label: "RPC/performance reliability",
    keywords: ["rpc", "latency", "timeout", "rate limit", "429", "performance", "node", "provider", "connection"],
    problem: (chain) => `${chain} RPC reliability and performance issues create fragile apps`,
    angle: (chain) => `${chain} RPC health/failover workbench for hackathon demos`,
  },
  {
    id: "deployment-config",
    label: "Deployment/config friction",
    keywords: ["deploy", "deployment", "verify", "config", "environment", "build", "compile", "version"],
    problem: (chain) => `${chain} deployment and configuration workflows create avoidable builder friction`,
    angle: (chain) => `${chain} deploy doctor that checks config, versions, and verification`,
  },
  {
    id: "tokens-payments",
    label: "Token/payment integration",
    keywords: ["token", "usdc", "payment", "transfer", "mint", "account", "balance", "allowance", "stablecoin"],
    problem: (chain) => `${chain} token and payment integrations still have repeated edge-case failures`,
    angle: (chain) => `${chain} token/payment integration test harness with sponsor SDK paths`,
  },
  {
    id: "security",
    label: "Security/risk",
    keywords: ["security", "exploit", "vulnerability", "attack", "audit", "permission", "upgrade", "key", "private"],
    problem: (chain) => `${chain} apps need better lightweight security and risk checks before demos ship`,
    angle: (chain) => `${chain} hackathon security preflight scanner`,
  },
  {
    id: "docs-sdk",
    label: "Docs/SDK confusion",
    keywords: ["docs", "documentation", "example", "sdk", "api", "typescript", "type", "deprecated", "migration"],
    problem: (chain) => `${chain} SDK/docs gaps slow down builders and cause repeated integration mistakes`,
    angle: (chain) => `${chain} docs-to-working-example agent for common builder tasks`,
  },
  {
    id: "indexing-data",
    label: "Indexing/data access",
    keywords: ["index", "indexer", "query", "events", "logs", "history", "data", "analytics"],
    problem: (chain) => `${chain} historical data and event indexing remain painful for app builders`,
    angle: (chain) => `${chain} instant event/indexing starter for hackathon apps`,
  },
];

export async function refreshProblems(chains?: string[]): Promise<ProblemRefreshResult> {
  const runId = `problems-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const warnings: string[] = [];
  const configs = getProblemSourceConfigs(chains);
  const allEvidence: ProblemEvidence[] = [];

  for (const config of configs) {
    const [github, stack] = await Promise.all([
      collectGitHubIssues(config.chain, config.githubRepos, config.githubQueries, warnings),
      config.stackExchange ? collectStackExchange(config.chain, config.stackExchange, warnings) : Promise.resolve([]),
    ]);
    allEvidence.push(...github, ...stack);
  }

  const clusters = clusterEvidence(allEvidence);
  const stored = await persistProblemMiningResult(allEvidence, clusters);
  const top = await listTopProblemClusters(12);

  return {
    runId,
    chains: configs.map((config) => config.chain),
    evidenceFound: allEvidence.length,
    clustersStored: stored,
    top,
    warnings,
  };
}

async function collectGitHubIssues(chain: string, repos: string[], queries: string[], warnings: string[]): Promise<ProblemEvidence[]> {
  const token = getRealEnv("GITHUB_TOKEN");
  const evidence: ProblemEvidence[] = [];
  const since = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  for (const repo of repos) {
    for (const query of queries.slice(0, 4)) {
      try {
        const params = new URLSearchParams({
          q: `repo:${repo} is:issue created:>=${since} ${query}`,
          sort: "updated",
          order: "desc",
          per_page: "6",
        });
        const response = await fetch(`https://api.github.com/search/issues?${params.toString()}`, {
          signal: AbortSignal.timeout(12_000),
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "JudgeSwarmRadar/0.4 (+problem miner)",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (!response.ok) {
          warnings.push(`GitHub issue search failed for ${repo}/${query}: HTTP ${response.status}`);
          continue;
        }
        const json = (await response.json()) as {
          items?: Array<{
            id?: number;
            title?: string;
            html_url?: string;
            body?: string;
            created_at?: string;
            labels?: Array<{ name?: string }>;
          }>;
        };
        for (const item of json.items ?? []) {
          if (!item.html_url || !item.title) continue;
          evidence.push({
            id: makeId(`${chain}:github:${item.id ?? item.html_url}`),
            chain,
            sourceType: "github_issue",
            sourceName: repo,
            title: item.title,
            url: item.html_url,
            body: (item.body ?? "").slice(0, 2_000),
            tags: (item.labels ?? []).map((label) => label.name).filter((label): label is string => Boolean(label)),
            createdAt: safeIso(item.created_at ?? ""),
            discoveredAt: new Date().toISOString(),
          });
        }
      } catch (error) {
        warnings.push(`GitHub issue search failed for ${repo}/${query}: ${error instanceof Error ? error.message : "unknown error"}`);
      }
    }
  }

  return dedupeEvidence(evidence);
}

async function collectStackExchange(
  chain: string,
  config: { site: string; tags: string[]; queries: string[] },
  warnings: string[],
): Promise<ProblemEvidence[]> {
  const evidence: ProblemEvidence[] = [];
  const fromDate = Math.floor((Date.now() - 365 * 24 * 60 * 60 * 1000) / 1000);
  const searches = [
    ...config.tags.slice(0, 5).map((tag) => ({ tagged: tag, q: "" })),
    ...config.queries.slice(0, 5).map((q) => ({ tagged: "", q })),
  ];

  for (const search of searches) {
    try {
      const params = new URLSearchParams({
        order: "desc",
        sort: "creation",
        site: config.site,
        pagesize: "8",
        fromdate: String(fromDate),
        filter: "default",
      });
      if (search.tagged) params.set("tagged", search.tagged);
      if (search.q) params.set("q", search.q);
      const response = await fetch(`https://api.stackexchange.com/2.3/search/advanced?${params.toString()}`, {
        signal: AbortSignal.timeout(12_000),
        headers: {
          Accept: "application/json",
          "User-Agent": "JudgeSwarmRadar/0.4 (+StackExchange public API)",
        },
      });
      if (!response.ok) {
        warnings.push(`StackExchange search failed for ${chain}/${search.tagged || search.q}: HTTP ${response.status}`);
        continue;
      }
      const json = (await response.json()) as {
        items?: Array<{
          question_id?: number;
          title?: string;
          link?: string;
          tags?: string[];
          creation_date?: number;
        }>;
        error_message?: string;
      };
      if (json.error_message) warnings.push(`StackExchange warning for ${chain}: ${json.error_message}`);
      for (const item of json.items ?? []) {
        if (!item.link || !item.title) continue;
        evidence.push({
          id: makeId(`${chain}:stack:${item.question_id ?? item.link}`),
          chain,
          sourceType: "stackexchange",
          sourceName: config.site,
          title: decodeHtml(item.title),
          url: item.link,
          body: "",
          tags: item.tags ?? [],
          createdAt: item.creation_date ? new Date(item.creation_date * 1000).toISOString() : null,
          discoveredAt: new Date().toISOString(),
        });
      }
    } catch (error) {
      warnings.push(`StackExchange search failed for ${chain}/${search.tagged || search.q}: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  return dedupeEvidence(evidence);
}

export function clusterEvidence(evidence: ProblemEvidence[]): ChainProblemCluster[] {
  const grouped = new Map<string, ProblemEvidence[]>();
  for (const item of evidence) {
    const category = categorizeEvidence(item);
    const key = `${item.chain}:${category.id}`;
    grouped.set(key, [...(grouped.get(key) ?? []), item]);
  }

  const now = new Date().toISOString();
  return [...grouped.entries()]
    .map(([key, items]) => {
      const [chain, categoryId] = key.split(":");
      const category = CATEGORIES.find((candidate) => candidate.id === categoryId) ?? CATEGORIES[CATEGORIES.length - 1];
      const sources = [...new Set(items.map((item) => `${item.sourceType}:${item.sourceName}`))];
      const exampleUrls = [...new Set(items.map((item) => item.url))].slice(0, 5);
      const severity: ChainProblemCluster["severity"] = items.length >= 8 ? "high" : items.length >= 3 ? "medium" : "low";
      return {
        id: makeId(key),
        chain,
        category: category.label,
        problem: category.problem(chain),
        summary: `${items.length} source-linked signals across ${sources.length} source groups suggest this is a recurring ${chain} builder problem.`,
        severity,
        evidenceCount: items.length,
        sources,
        exampleUrls,
        hackathonAngle: category.angle(chain),
        updatedAt: now,
      };
    })
    .filter((cluster) => cluster.evidenceCount >= 2)
    .sort((a, b) => b.evidenceCount - a.evidenceCount);
}

function categorizeEvidence(item: ProblemEvidence): ProblemCategory {
  const text = `${item.title} ${item.body} ${item.tags.join(" ")}`.toLowerCase();
  let best = CATEGORIES[CATEGORIES.length - 1];
  let bestScore = -1;
  for (const category of CATEGORIES) {
    const score = category.keywords.reduce((sum, keyword) => sum + (text.includes(keyword) ? 1 : 0), 0);
    if (score > bestScore) {
      best = category;
      bestScore = score;
    }
  }
  return best;
}

function dedupeEvidence(items: ProblemEvidence[]): ProblemEvidence[] {
  const seen = new Set<string>();
  const deduped: ProblemEvidence[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    deduped.push(item);
  }
  return deduped;
}

function makeId(input: string): string {
  return createHash("sha256").update(input).digest("hex").slice(0, 32);
}

function safeIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function decodeHtml(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}
