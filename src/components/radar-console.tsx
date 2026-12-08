"use client";

import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import type { BountyTrack, ChainProblemCluster, HackathonOpportunity, KnowledgeStat, RadarResult, RankedIdea, RecentRun, SponsorIntelligence, WinnerPattern } from "@/lib/types";

const DEFAULT_CHAINS = "Ethereum";

export function RadarConsole() {
  const [builderProfile, setBuilderProfile] = useState(
    "Solo builder. Strong at Next.js, AI agents, TypeScript, and fast Web3 demos. Do not estimate my build timeline; only judge idea quality.",
  );
  const [hackathonContext, setHackathonContext] = useState(
    "Find active online Web3 hackathon opportunities. Prioritize ideas that are evidence-backed, sponsor-aligned, and not generic AI wrappers.",
  );
  const [focusChains, setFocusChains] = useState(DEFAULT_CHAINS);
  const [strategyProfile, setStrategyProfile] = useState<"ethereum" | "solana" | "base" | "monad" | "mixed">("ethereum");
  const [customSources, setCustomSources] = useState("");
  const [maxSources, setMaxSources] = useState(18);
  const [result, setResult] = useState<RadarResult | null>(null);
  const [recentRuns, setRecentRuns] = useState<RecentRun[]>([]);
  const [knowledgeStats, setKnowledgeStats] = useState<KnowledgeStat[]>([]);
  const [hackathons, setHackathons] = useState<HackathonOpportunity[]>([]);
  const [bounties, setBounties] = useState<BountyTrack[]>([]);
  const [problemClusters, setProblemClusters] = useState<ChainProblemCluster[]>([]);
  const [winnerPatterns, setWinnerPatterns] = useState<WinnerPattern[]>([]);
  const [sponsors, setSponsors] = useState<SponsorIntelligence[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const recommended = useMemo(() => {
    if (!result) return null;
    return result.ideas.find((idea) => idea.id === result.recommendedIdeaId) ?? result.ideas[0] ?? null;
  }, [result]);

  useEffect(() => {
    void loadRecentRuns();
    void loadKnowledgeStats();
    void loadHackathons();
    void loadBounties();
    void loadProblems();
    void loadWinnerPatterns();
    void loadSponsors();
  }, []);

  async function loadRecentRuns() {
    try {
      const response = await fetch("/api/runs");
      const json = await response.json();
      if (response.ok) setRecentRuns((json.runs ?? []) as RecentRun[]);
    } catch {
      setRecentRuns([]);
    }
  }

  async function loadKnowledgeStats() {
    try {
      const response = await fetch("/api/knowledge/stats");
      const json = await response.json();
      if (response.ok) setKnowledgeStats((json.stats ?? []) as KnowledgeStat[]);
    } catch {
      setKnowledgeStats([]);
    }
  }

  async function loadHackathons() {
    try {
      const response = await fetch("/api/hackathons");
      const json = await response.json();
      if (response.ok) setHackathons((json.hackathons ?? []) as HackathonOpportunity[]);
    } catch {
      setHackathons([]);
    }
  }

  async function loadBounties() {
    try {
      const response = await fetch("/api/bounties");
      const json = await response.json();
      if (response.ok) setBounties((json.bounties ?? []) as BountyTrack[]);
    } catch {
      setBounties([]);
    }
  }

  async function loadProblems() {
    try {
      const response = await fetch("/api/problems");
      const json = await response.json();
      if (response.ok) setProblemClusters((json.problems ?? []) as ChainProblemCluster[]);
    } catch {
      setProblemClusters([]);
    }
  }

  async function loadWinnerPatterns() {
    try {
      const response = await fetch("/api/winners");
      const json = await response.json();
      if (response.ok) setWinnerPatterns((json.patterns ?? []) as WinnerPattern[]);
    } catch {
      setWinnerPatterns([]);
    }
  }

  async function loadSponsors() {
    try {
      const response = await fetch("/api/sponsors");
      const json = await response.json();
      if (response.ok) setSponsors((json.sponsors ?? []) as SponsorIntelligence[]);
    } catch {
      setSponsors([]);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/radar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          builderProfile,
          hackathonContext,
          focusChains: splitLinesOrCommas(focusChains),
          customSources: splitLinesOrCommas(customSources),
          maxSources,
          strategyProfile,
          smokeMode: typeof window !== "undefined" && window.localStorage.getItem("judgeswarm-smoke") === "1",
        }),
      });

      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Radar run failed");
      setResult(json as RadarResult);
      await loadRecentRuns();
      await loadKnowledgeStats();
      await loadHackathons();
      await loadBounties();
      await loadProblems();
      await loadWinnerPatterns();
      await loadSponsors();
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8">
      <section className="grid gap-6 rounded-[2rem] border border-neutral-200 bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-[1.1fr_0.9fr] dark:border-neutral-800 dark:bg-neutral-950">
        <div className="space-y-5">
          <div className="inline-flex rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-medium text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
            Phase 1 · GPT + Jina + Neon · local brutal judge
          </div>
          <div className="space-y-4">
            <h1 className="max-w-4xl text-4xl font-semibold tracking-tight text-neutral-950 sm:text-6xl dark:text-neutral-50">
              JudgeSwarm Radar
            </h1>
            <p className="max-w-2xl text-base leading-7 text-neutral-600 sm:text-lg dark:text-neutral-300">
              A non-agreeable Web3 hackathon idea engine. It reads high-signal sources, extracts chain problems,
              returns 3 knowledge-backed ideas, and brutally judges which one deserves your attention.
            </p>
          </div>
        </div>
        <div className="grid content-end gap-3 rounded-3xl bg-neutral-950 p-5 text-neutral-50 dark:bg-neutral-900">
          <StatusPill label="OpenAI" active={result?.environment.hasOpenAiKey} unknown={!result} />
          <StatusPill
            label="Judge engine"
            active={Boolean(result)}
            unknown={!result}
            value={result?.environment.judgeMode === "gemini" ? "Gemini Decision" : "local"}
          />
          <StatusPill label="Neon / Postgres" active={result?.environment.hasDatabaseUrl} unknown={!result} />
          <StatusPill label="Jina source search" active={result?.environment.jinaEnabled} unknown={!result} />
          <p className="text-sm leading-6 text-neutral-400">
            Add keys and optional <code className="font-mono text-neutral-200">DATABASE_URL</code> in{" "}
            <code className="font-mono text-neutral-200">.env.local</code>. Gemini Decision is optional; local brutal scoring is the default.
          </p>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[420px_1fr]">
        <form onSubmit={onSubmit} className="h-fit space-y-5 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
          <div>
            <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">Run radar</h2>
            <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
              Give it your context. The agent should judge ideas, not your speed.
            </p>
          </div>

          <Field label="Builder profile" htmlFor="builder-profile" hint="Skills, constraints, and judging preferences.">
            <textarea
              id="builder-profile"
              value={builderProfile}
              onChange={(event) => setBuilderProfile(event.target.value)}
              className="min-h-28 w-full resize-y rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm leading-6 text-neutral-950 outline-none transition focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 dark:focus-visible:ring-neutral-200"
            />
          </Field>

          <Field label="Hackathon context" htmlFor="hackathon-context" hint="Paste a hackathon URL/name or leave broad.">
            <textarea
              id="hackathon-context"
              value={hackathonContext}
              onChange={(event) => setHackathonContext(event.target.value)}
              className="min-h-28 w-full resize-y rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm leading-6 text-neutral-950 outline-none transition focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 dark:focus-visible:ring-neutral-200"
            />
          </Field>

          <Field label="Focus chains" htmlFor="focus-chains" hint="Comma-separated.">
            <input
              id="focus-chains"
              value={focusChains}
              onChange={(event) => setFocusChains(event.target.value)}
              className="h-11 w-full rounded-2xl border border-neutral-200 bg-white px-4 text-sm text-neutral-950 outline-none transition focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 dark:focus-visible:ring-neutral-200"
              autoComplete="off"
            />
          </Field>

          <Field label="Strategy profile" htmlFor="strategy-profile" hint="Use Ethereum mode for this session. Solana/Base/Monad use different winner logic.">
            <select
              id="strategy-profile"
              value={strategyProfile}
              onChange={(event) => setStrategyProfile(event.target.value as typeof strategyProfile)}
              className="h-11 w-full rounded-2xl border border-neutral-200 bg-white px-4 text-sm text-neutral-950 outline-none transition focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 dark:focus-visible:ring-neutral-200"
            >
              <option value="ethereum">Ethereum / ETHGlobal</option>
              <option value="solana">Solana / Colosseum</option>
              <option value="base">Base / Coinbase</option>
              <option value="monad">Monad</option>
              <option value="mixed">Mixed</option>
            </select>
          </Field>

          <Field label="Custom sources" htmlFor="custom-sources" hint="Optional URLs, one per line. Good for hackathon pages or blogs.">
            <textarea
              id="custom-sources"
              value={customSources}
              onChange={(event) => setCustomSources(event.target.value)}
              placeholder="https://example.com/hackathon\nhttps://example.com/blog/post"
              className="min-h-24 w-full resize-y rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm leading-6 text-neutral-950 outline-none transition placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 dark:focus-visible:ring-neutral-200"
            />
          </Field>

          <Field label="Max sources" htmlFor="max-sources" hint="Higher reads more Jina + seeded sources, but runs slower.">
            <input
              id="max-sources"
              type="number"
              min={8}
              max={30}
              value={maxSources}
              onChange={(event) => setMaxSources(Number(event.target.value))}
              className="h-11 w-full rounded-2xl border border-neutral-200 bg-white px-4 font-mono text-sm tabular-nums text-neutral-950 outline-none transition focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 dark:focus-visible:ring-neutral-200"
            />
          </Field>

          <button
            type="submit"
            disabled={isLoading}
            className="flex min-h-11 w-full items-center justify-center rounded-2xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-neutral-800 focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-neutral-50 dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:ring-neutral-200"
          >
            {isLoading ? "Running brutal council..." : "Generate 3 ideas"}
          </button>
        </form>

        <div className="min-h-[620px] rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950" aria-live="polite">
          {isLoading ? <LoadingState /> : null}
          {error ? <ErrorState message={error} /> : null}
          {!isLoading && !error && !result ? <EmptyState /> : null}
          {!isLoading && !error && result ? <Results result={result} recommended={recommended} /> : null}
        </div>
      </section>

      <RecentRuns runs={recentRuns} />
      <HackathonPanel hackathons={hackathons} />
      <BountyPanel bounties={bounties} />
      <ProblemPanel problems={problemClusters} />
      <WinnerPatternPanel patterns={winnerPatterns} />
      <SponsorPanel sponsors={sponsors} />
      <KnowledgeStats stats={knowledgeStats} />
    </div>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-neutral-900 dark:text-neutral-100">
        {label}
      </label>
      {children}
      <p className="text-xs leading-5 text-neutral-500 dark:text-neutral-500">{hint}</p>
    </div>
  );
}

function StatusPill({ label, active, unknown, value }: { label: string; active?: boolean; unknown: boolean; value?: string }) {
  const text = unknown ? "unknown until run" : value ?? (active ? "configured" : "missing");
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
      <span className="text-sm font-medium">{label}</span>
      <span className="font-mono text-xs tabular-nums text-neutral-300">{text}</span>
    </div>
  );
}

function RecentRuns({ runs }: { runs: RecentRun[] }) {
  if (!runs.length) return null;

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">Recent memory</h2>
          <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
            Stored runs from Neon. This is the start of the agent’s rejected/accepted idea memory.
          </p>
        </div>
        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
          {runs.length} saved
        </span>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {runs.map((run) => (
          <article key={run.runId} className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
            <p className="font-mono text-xs text-neutral-500 tabular-nums">{formatShortDate(run.createdAt)}</p>
            <h3 className="mt-2 line-clamp-2 min-h-10 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
              {run.recommendedIdeaTitle ?? "No recommendation saved"}
            </h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <MiniMetric label="score" value={run.topScore === null ? "--" : formatScore(run.topScore)} />
              <MiniMetric label="src" value={String(run.sourceCount)} />
              <MiniMetric label="jina" value={String(run.jinaSourceCount)} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-neutral-100 px-2 py-2 dark:bg-neutral-900">
      <p className="font-mono text-sm font-semibold tabular-nums text-neutral-950 dark:text-neutral-50">{value}</p>
      <p className="mt-0.5 text-[10px] uppercase tracking-wide text-neutral-500">{label}</p>
    </div>
  );
}

function HackathonPanel({ hackathons }: { hackathons: HackathonOpportunity[] }) {
  if (!hackathons.length) return null;

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">Hackathon radar</h2>
          <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
            Active competitions ranked by Web3 relevance, online fit, sponsor/chain signal, and timing.
          </p>
        </div>
        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
          {hackathons.length} tracked
        </span>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {hackathons.slice(0, 6).map((hackathon) => (
          <article key={hackathon.id} className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">{hackathon.platform}</p>
                <h3 className="mt-1 line-clamp-2 font-semibold text-neutral-950 dark:text-neutral-50">{hackathon.name}</h3>
              </div>
              <span className="rounded-full bg-neutral-950 px-2.5 py-1 font-mono text-xs tabular-nums text-white dark:bg-neutral-50 dark:text-neutral-950">
                {formatScore(hackathon.opportunityScore)}
              </span>
            </div>
            <p className="mt-3 line-clamp-2 text-sm leading-6 text-neutral-600 dark:text-neutral-400">{hackathon.reason}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[hackathon.eventType, hackathon.onlineEligible ? "remote-eligible" : "trend-only", ...hackathon.chains, ...hackathon.tags]
                .filter(Boolean)
                .slice(0, 6)
                .map((tag) => (
                <span key={tag} className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
                  {tag}
                </span>
              ))}
            </div>
            <a
              href={hackathon.url}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex min-h-10 items-center rounded-full border border-neutral-200 px-3 text-sm font-medium text-neutral-900 transition hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:border-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-900 dark:focus-visible:ring-neutral-200"
            >
              Open
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}

function BountyPanel({ bounties }: { bounties: BountyTrack[] }) {
  if (!bounties.length) return null;

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">Bounty track miner</h2>
          <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
            Exact tracks, sponsor requirements, primitives, and judging text. This is the highest-priority idea signal.
          </p>
        </div>
        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
          {bounties.length} tracks
        </span>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {bounties.slice(0, 6).map((bounty) => (
          <article key={bounty.id} className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">{bounty.hackathonName}</p>
                <h3 className="mt-1 line-clamp-2 font-semibold text-neutral-950 dark:text-neutral-50">{bounty.trackName}</h3>
              </div>
              <span className="rounded-full bg-neutral-950 px-2.5 py-1 font-mono text-xs tabular-nums text-white dark:bg-neutral-50 dark:text-neutral-950">
                {formatScore(bounty.opportunityScore)}
              </span>
            </div>
            <p className="mt-3 line-clamp-2 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
              {bounty.requiredPrimitive}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[bounty.sponsor, bounty.prize, ...bounty.tags].filter(Boolean).slice(0, 5).map((tag) => (
                <span key={String(tag)} className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
                  {tag}
                </span>
              ))}
            </div>
            <a
              href={bounty.hackathonUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex min-h-10 items-center rounded-full border border-neutral-200 px-3 text-sm font-medium text-neutral-900 transition hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:border-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-900 dark:focus-visible:ring-neutral-200"
            >
              Track source
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}

function ProblemPanel({ problems }: { problems: ChainProblemCluster[] }) {
  if (!problems.length) return null;

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">Problem miner</h2>
          <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
            Real builder pain mined from public GitHub issues, Stack Exchange, and forums.
          </p>
        </div>
        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
          {problems.length} clusters
        </span>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {problems.slice(0, 6).map((problem) => (
          <article key={problem.id} className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
                {problem.chain}
              </span>
              <span className="rounded-full bg-neutral-950 px-2.5 py-1 text-xs font-medium text-white dark:bg-neutral-50 dark:text-neutral-950">
                {problem.severity}
              </span>
              <span className="font-mono text-xs tabular-nums text-neutral-500">{problem.evidenceCount} signals</span>
            </div>
            <h3 className="mt-3 line-clamp-2 font-semibold text-neutral-950 dark:text-neutral-50">{problem.problem}</h3>
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-neutral-600 dark:text-neutral-400">{problem.hackathonAngle}</p>
            {problem.exampleUrls[0] ? (
              <a
                href={problem.exampleUrls[0]}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex min-h-10 items-center rounded-full border border-neutral-200 px-3 text-sm font-medium text-neutral-900 transition hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:border-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-900 dark:focus-visible:ring-neutral-200"
              >
                Evidence
              </a>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}

function WinnerPatternPanel({ patterns }: { patterns: WinnerPattern[] }) {
  if (!patterns.length) return null;

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">Winner patterns</h2>
          <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
            Patterns mined from public winner/finalist summaries, demos, sponsor posts, and showcase pages.
          </p>
        </div>
        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
          {patterns.length} patterns
        </span>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {patterns.slice(0, 6).map((pattern) => (
          <article key={pattern.id} className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
                {pattern.ecosystem}
              </span>
              <span className="rounded-full bg-neutral-950 px-2.5 py-1 text-xs font-medium text-white dark:bg-neutral-50 dark:text-neutral-950">
                {pattern.confidence}
              </span>
            </div>
            <h3 className="mt-3 line-clamp-2 font-semibold text-neutral-950 dark:text-neutral-50">{pattern.hackathon}</h3>
            <p className="mt-2 line-clamp-3 text-sm leading-6 text-neutral-600 dark:text-neutral-400">{pattern.pattern}</p>
            {pattern.onlinePresenceSignals.length ? (
              <p className="mt-3 line-clamp-2 text-xs leading-5 text-neutral-500">Online: {pattern.onlinePresenceSignals.join("; ")}</p>
            ) : null}
            <a
              href={pattern.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex min-h-10 items-center rounded-full border border-neutral-200 px-3 text-sm font-medium text-neutral-900 transition hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:border-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-900 dark:focus-visible:ring-neutral-200"
            >
              Source
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}

function SponsorPanel({ sponsors }: { sponsors: SponsorIntelligence[] }) {
  if (!sponsors.length) return null;

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">Sponsor intelligence</h2>
          <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
            Ethereum/EVM sponsor APIs, reward patterns, and current narratives for bounty-first ideas.
          </p>
        </div>
        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
          {sponsors.length} sponsors
        </span>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {sponsors.slice(0, 6).map((sponsor) => (
          <article key={sponsor.id} className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">{sponsor.sponsor}</h3>
              <span className="rounded-full bg-neutral-950 px-2.5 py-1 text-xs font-medium text-white dark:bg-neutral-50 dark:text-neutral-950">
                {sponsor.confidence}
              </span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
              APIs: {sponsor.apis.slice(0, 5).join(", ") || "unknown"}
            </p>
            <p className="mt-2 line-clamp-2 text-xs leading-5 text-neutral-500">
              Rewards: {sponsor.whatTheyReward.slice(0, 2).join("; ") || "unknown from current sources"}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

function KnowledgeStats({ stats }: { stats: KnowledgeStat[] }) {
  if (!stats.length) return null;

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">Chain knowledge base</h2>
          <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
            Stored intelligence by chain. This is what future radar runs use as long-term context.
          </p>
        </div>
        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
          {stats.reduce((sum, stat) => sum + stat.count, 0)} items
        </span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <article key={stat.chain} className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">{stat.chain}</h3>
              <span className="rounded-full bg-neutral-100 px-2.5 py-1 font-mono text-xs tabular-nums text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
                {stat.count}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <MiniMetric label="avg score" value={formatScore(stat.avgImportance)} />
              <MiniMetric label="latest" value={stat.latestAt ? formatShortDate(stat.latestAt).split(",")[0] : "--"} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function LoadingState() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-56 animate-pulse rounded-full bg-neutral-200 dark:bg-neutral-800" />
      <div className="grid gap-3 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-3xl bg-neutral-100 dark:bg-neutral-900" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-3xl bg-neutral-100 dark:bg-neutral-900" />
        ))}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex min-h-[560px] flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-200 p-8 text-center dark:border-neutral-800">
      <div className="mb-4 rounded-full bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
        No run yet
      </div>
      <h2 className="text-2xl font-semibold text-neutral-950 dark:text-neutral-50">Start with a brutal idea pass.</h2>
      <p className="mt-3 max-w-md text-sm leading-6 text-neutral-600 dark:text-neutral-400">
        The first run will fetch public sources, extract problem signals, generate 3 evidence-backed ideas, and rank them with the judge council.
      </p>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="rounded-3xl border border-red-200 bg-red-50 p-5 text-red-950 dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-100">
      <h2 className="font-semibold">Radar failed</h2>
      <p className="mt-2 text-sm leading-6">{message}</p>
    </div>
  );
}

function Results({ result, recommended }: { result: RadarResult; recommended: RankedIdea | null }) {
  return (
    <div className="space-y-6">
      {result.warnings.length ? (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-4 text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-100">
          <h2 className="text-sm font-semibold">Warnings</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6">
            {result.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {recommended ? <RecommendedIdea idea={recommended} /> : null}

      <section className="grid gap-3 md:grid-cols-3">
        <Metric label="Sources read" value={String(result.sources.filter((source) => source.ok).length)} />
        <Metric label="Jina found" value={String(result.sources.filter((source) => source.discovery === "jina").length)} />
        <Metric label="Problems found" value={String(result.problems.length)} />
      </section>

      <section className="rounded-3xl border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Brutal summary</h2>
        <p className="mt-3 text-sm leading-6 text-neutral-700 dark:text-neutral-300">{result.brutalSummary}</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">Knowledge-backed shortlist</h2>
        {result.ideas.map((idea, index) => (
          <IdeaRow key={idea.id} idea={idea} rank={index + 1} />
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">Problem signals</h2>
        <div className="grid gap-3">
          {result.problems.map((problem, index) => (
            <div key={`${problem.chain}-${index}`} className="rounded-3xl border border-neutral-200 p-4 dark:border-neutral-800">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
                  {problem.chain}
                </span>
                <span className="font-mono text-xs uppercase tabular-nums text-neutral-500">{problem.severity}</span>
              </div>
              <h3 className="mt-3 font-semibold text-neutral-950 dark:text-neutral-50">{problem.problem}</h3>
              <p className="mt-2 text-sm leading-6 text-neutral-600 dark:text-neutral-400">{problem.evidence}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function RecommendedIdea({ idea }: { idea: RankedIdea }) {
  return (
    <section className="rounded-[1.75rem] bg-neutral-950 p-5 text-neutral-50 dark:bg-neutral-900">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-neutral-400">Recommended idea</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">{idea.title}</h2>
        </div>
        <div className="rounded-2xl bg-white/10 px-4 py-3 text-right">
          <p className="text-xs text-neutral-400">Win score</p>
          <p className="font-mono text-3xl font-semibold tabular-nums">{formatScore(idea.score)}</p>
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-neutral-300">{idea.oneLiner}</p>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <DarkMetric label="Yes" value={String(idea.judgeVotes.yes)} />
        <DarkMetric label="Maybe" value={String(idea.judgeVotes.maybe)} />
        <DarkMetric label="No" value={String(idea.judgeVotes.no)} />
      </div>
      <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-4">
        <h3 className="text-sm font-semibold">Why it should not win</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-neutral-300">
          {idea.whyShouldNotWin.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function IdeaRow({ idea, rank }: { idea: RankedIdea; rank: number }) {
  return (
    <details className="group rounded-3xl border border-neutral-200 p-4 open:bg-neutral-50 dark:border-neutral-800 dark:open:bg-neutral-900/40">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:focus-visible:ring-neutral-200">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-neutral-500 tabular-nums">#{rank}</span>
            <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
              {idea.verdict}
            </span>
            {idea.ideaType ? (
              <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                {idea.ideaType}
              </span>
            ) : null}
            <span className="font-mono text-xs text-neutral-500 tabular-nums">{formatScore(idea.score)}/100</span>
          </div>
          <h3 className="mt-2 font-semibold text-neutral-950 dark:text-neutral-50">{idea.title}</h3>
          <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-400">{idea.oneLiner}</p>
          {idea.originProblem || idea.originHackathon || idea.originBounty ? (
            <p className="mt-2 line-clamp-2 text-xs leading-5 text-neutral-500 dark:text-neutral-500">
              {idea.originProblem ? `Problem: ${idea.originProblem}` : ""}
              {idea.originProblem && (idea.originHackathon || idea.originBounty) ? " · " : ""}
              {idea.originHackathon ? `Hackathon: ${idea.originHackathon}` : ""}
              {idea.originHackathon && idea.originBounty ? " · " : ""}
              {idea.originBounty ? `Bounty: ${idea.originBounty}` : ""}
            </p>
          ) : null}
        </div>
        <span className="rounded-full border border-neutral-200 px-3 py-1 text-xs text-neutral-500 group-open:bg-white dark:border-neutral-800 dark:group-open:bg-neutral-950">
          details
        </span>
      </summary>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <IdeaList title="Why it can win" items={idea.whyCanWin} />
        <IdeaList title="Why it should not win" items={idea.whyShouldNotWin} />
        <div className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800 lg:col-span-2">
          <h4 className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">Brutal judge objection</h4>
          <p className="mt-2 text-sm leading-6 text-neutral-700 dark:text-neutral-300">{idea.brutalJudgeObjection}</p>
          <h4 className="mt-4 text-sm font-semibold text-neutral-950 dark:text-neutral-50">Sharper version</h4>
          <p className="mt-2 text-sm leading-6 text-neutral-700 dark:text-neutral-300">{idea.sharpenedVersion}</p>
        </div>
        <div className="grid gap-3 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800 lg:col-span-2 md:grid-cols-2">
          <EvidenceBlock title="Knowledge basis" value={idea.knowledgeBasis} />
          <EvidenceBlock title="Hackathon basis" value={idea.hackathonBasis} />
          <EvidenceBlock title="Judge basis" value={idea.judgeBasis} />
          <EvidenceBlock title="Winner pattern" value={idea.winnerPatternBasis} />
        </div>
        {idea.evidenceLinks?.length ? (
          <div className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800 lg:col-span-2">
            <h4 className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">Evidence links</h4>
            <div className="mt-3 flex flex-wrap gap-2">
              {idea.evidenceLinks.slice(0, 5).map((link) => (
                <a
                  key={link}
                  href={link}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center rounded-full border border-neutral-200 px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-900 dark:focus-visible:ring-neutral-200"
                >
                  Source
                </a>
              ))}
            </div>
          </div>
        ) : null}
        <div className="grid gap-2 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800 lg:col-span-2 md:grid-cols-3">
          <Badge label="Crypto" value={idea.cryptoNecessity} />
          <Badge label="Sponsor" value={idea.sponsorFit} />
          <Badge label="Novelty" value={idea.novelty} />
          <Badge label="Crowded" value={idea.crowdedness} />
          <Badge label="Evidence" value={idea.evidenceStrength} />
          <Badge label="Risk" value={idea.judgeRisk} />
        </div>
      </div>
    </details>
  );
}

function IdeaList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
      <h4 className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">{title}</h4>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-neutral-600 dark:text-neutral-400">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function EvidenceBlock({ title, value }: { title: string; value?: string }) {
  return (
    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{title}</h4>
      <p className="mt-1 text-sm leading-6 text-neutral-700 dark:text-neutral-300">{value || "unknown from current sources"}</p>
    </div>
  );
}

function Metric({ label, value, small = false }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="rounded-3xl border border-neutral-200 p-4 dark:border-neutral-800">
      <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">{label}</p>
      <p className={`mt-2 font-mono font-semibold tabular-nums text-neutral-950 dark:text-neutral-50 ${small ? "text-sm" : "text-2xl"}`}>{value}</p>
    </div>
  );
}

function DarkMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
      <p className="text-xs text-neutral-400">{label}</p>
      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Badge({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-neutral-100 px-3 py-2 dark:bg-neutral-900">
      <span className="text-xs text-neutral-500">{label}</span>
      <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">{value}</span>
    </div>
  );
}

function splitLinesOrCommas(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatScore(value: number): string {
  if (!Number.isFinite(value)) return "--";
  const normalized = Math.round(Math.max(0, Math.min(100, value)));
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(normalized);
}

function formatShortDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
