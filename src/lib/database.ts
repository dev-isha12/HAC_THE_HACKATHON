import { Pool } from "pg";
import { getRealEnv } from "./env";
import type {
  BountyTrack,
  ChainProblemCluster,
  HackathonOpportunity,
  KnowledgeItem,
  KnowledgeStat,
  ProblemEvidence,
  RadarMemoryContext,
  RadarResult,
  RecentRun,
  SponsorIntelligence,
  WinnerPattern,
} from "./types";

let pool: Pool | null = null;
let schemaReady = false;

function cleanText(value: string): string {
  return value.replace(/\u0000/g, "");
}

function json(value: unknown): string {
  return JSON.stringify(value, (_key, item) => (typeof item === "string" ? cleanText(item) : item));
}

export function hasDatabaseUrl(): boolean {
  return Boolean(getRealEnv("DATABASE_URL"));
}

function getPool(): Pool | null {
  const connectionString = normalizePostgresConnectionString(getRealEnv("DATABASE_URL"));
  if (!connectionString) return null;
  if (!pool) {
    pool = new Pool({
      connectionString,
      ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 10_000,
    });
  }
  return pool;
}

function normalizePostgresConnectionString(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    const sslmode = url.searchParams.get("sslmode");
    if (sslmode === "require" || sslmode === "prefer" || sslmode === "verify-ca") {
      url.searchParams.set("sslmode", "verify-full");
    }
    return url.toString();
  } catch {
    return value;
  }
}

export async function persistRadarResultToDatabase(result: RadarResult): Promise<void> {
  const db = getPool();
  if (!db) return;

  await ensureSchema(db);

  const client = await db.connect();
  try {
    await client.query("begin");

    await client.query(
      `insert into radar_runs (
        run_id, created_at, recommended_idea_id, brutal_summary, inputs, environment, models, warnings, raw_result
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      on conflict (run_id) do update set
        recommended_idea_id = excluded.recommended_idea_id,
        brutal_summary = excluded.brutal_summary,
        inputs = excluded.inputs,
        environment = excluded.environment,
        models = excluded.models,
        warnings = excluded.warnings,
        raw_result = excluded.raw_result`,
      [
        result.runId,
        result.createdAt,
        result.recommendedIdeaId,
        result.brutalSummary,
        json(result.inputs),
        json(result.environment),
        json(result.model),
        json(result.warnings),
        json(result),
      ],
    );

    for (const source of result.sources) {
      await client.query(
        `insert into radar_sources (
          run_id, source_id, title, url, kind, chains, topics, weight, discovery, ok, status, content_type, text, error
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        on conflict (run_id, source_id) do update set
          title = excluded.title,
          url = excluded.url,
          kind = excluded.kind,
          chains = excluded.chains,
          topics = excluded.topics,
          weight = excluded.weight,
          discovery = excluded.discovery,
          ok = excluded.ok,
          status = excluded.status,
          content_type = excluded.content_type,
          text = excluded.text,
          error = excluded.error`,
        [
          result.runId,
          source.id,
          source.title,
          source.url,
          source.kind,
          json(source.chains),
          json(source.topics),
          source.weight,
          source.discovery ?? null,
          source.ok,
          source.status ?? null,
          source.contentType ?? null,
          cleanText(source.text),
          source.error ?? null,
        ],
      );
    }

    for (const [index, problem] of result.problems.entries()) {
      await client.query(
        `insert into radar_problems (
          run_id, ordinal, chain, problem, evidence, source_url, opportunity, severity
        ) values ($1, $2, $3, $4, $5, $6, $7, $8)
        on conflict (run_id, ordinal) do update set
          chain = excluded.chain,
          problem = excluded.problem,
          evidence = excluded.evidence,
          source_url = excluded.source_url,
          opportunity = excluded.opportunity,
          severity = excluded.severity`,
        [result.runId, index + 1, problem.chain, problem.problem, problem.evidence, problem.sourceUrl, problem.opportunity, problem.severity],
      );
    }

    for (const [index, idea] of result.ideas.entries()) {
      await client.query(
        `insert into radar_ideas (
          run_id, idea_id, rank, title, one_liner, score, verdict, judge_votes, target_chains,
          target_sponsors, crypto_necessity, sponsor_fit, novelty, crowdedness,
          evidence_strength, judge_risk, brutal_objection, sharpened_version, raw_idea
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
        on conflict (run_id, idea_id) do update set
          rank = excluded.rank,
          title = excluded.title,
          one_liner = excluded.one_liner,
          score = excluded.score,
          verdict = excluded.verdict,
          judge_votes = excluded.judge_votes,
          target_chains = excluded.target_chains,
          target_sponsors = excluded.target_sponsors,
          crypto_necessity = excluded.crypto_necessity,
          sponsor_fit = excluded.sponsor_fit,
          novelty = excluded.novelty,
          crowdedness = excluded.crowdedness,
          evidence_strength = excluded.evidence_strength,
          judge_risk = excluded.judge_risk,
          brutal_objection = excluded.brutal_objection,
          sharpened_version = excluded.sharpened_version,
          raw_idea = excluded.raw_idea`,
        [
          result.runId,
          idea.id,
          index + 1,
          idea.title,
          idea.oneLiner,
          idea.score,
          idea.verdict,
          json(idea.judgeVotes),
          json(idea.targetChains),
          json(idea.targetSponsors),
          idea.cryptoNecessity,
          idea.sponsorFit,
          idea.novelty,
          idea.crowdedness,
          idea.evidenceStrength,
          idea.judgeRisk,
          idea.brutalJudgeObjection,
          idea.sharpenedVersion,
          json(idea),
        ],
      );
    }

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function listRecentRuns(limit = 8): Promise<RecentRun[]> {
  const db = getPool();
  if (!db) return [];

  await ensureSchema(db);

  const result = await db.query<{
    run_id: string;
    created_at: Date;
    recommended_idea_id: string | null;
    recommended_idea_title: string | null;
    top_score: number | null;
    source_count: string;
    jina_source_count: string;
    idea_count: string;
  }>(
    `select
      r.run_id,
      r.created_at,
      r.recommended_idea_id,
      i.title as recommended_idea_title,
      i.score as top_score,
      count(distinct s.source_id) as source_count,
      count(distinct s.source_id) filter (where s.discovery = 'jina') as jina_source_count,
      count(distinct all_i.idea_id) as idea_count
    from radar_runs r
    left join radar_ideas i
      on i.run_id = r.run_id
      and i.idea_id = r.recommended_idea_id
    left join radar_sources s
      on s.run_id = r.run_id
    left join radar_ideas all_i
      on all_i.run_id = r.run_id
    group by r.run_id, r.created_at, r.recommended_idea_id, i.title, i.score
    order by r.created_at desc
    limit $1`,
    [Math.max(1, Math.min(30, limit))],
  );

  return result.rows.map((row) => ({
    runId: row.run_id,
    createdAt: row.created_at.toISOString(),
    recommendedIdeaId: row.recommended_idea_id,
    recommendedIdeaTitle: row.recommended_idea_title,
    topScore: row.top_score,
    sourceCount: Number(row.source_count),
    jinaSourceCount: Number(row.jina_source_count),
    ideaCount: Number(row.idea_count),
  }));
}

export async function persistKnowledgeItems(items: KnowledgeItem[]): Promise<number> {
  const db = getPool();
  if (!db || !items.length) return 0;

  await ensureSchema(db);
  let stored = 0;

  const client = await db.connect();
  try {
    await client.query("begin");
    for (const item of items) {
      await client.query(
        `insert into knowledge_items (
          id, chain, source_name, source_type, title, url, published_at, discovered_at,
          last_checked_at, summary, problem_signals, opportunity_signals, importance_score, raw_text
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        on conflict (id) do update set
          last_checked_at = excluded.last_checked_at,
          summary = excluded.summary,
          problem_signals = excluded.problem_signals,
          opportunity_signals = excluded.opportunity_signals,
          importance_score = excluded.importance_score,
          raw_text = excluded.raw_text`,
        [
          item.id,
          item.chain,
          item.sourceName,
          item.sourceType,
          item.title,
          item.url,
          item.publishedAt,
          item.discoveredAt,
          item.lastCheckedAt,
          item.summary,
          json(item.problemSignals),
          json(item.opportunitySignals),
          item.importanceScore,
          cleanText(item.rawText),
        ],
      );
      stored += 1;
    }
    await client.query("commit");
    return stored;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function getRadarMemoryContext(focusChains: string[] = []): Promise<RadarMemoryContext> {
  const empty: RadarMemoryContext = {
    recentRecommendations: [],
    rejectedIdeas: [],
    recurringProblems: [],
    recentKnowledge: [],
    activeHackathons: [],
    activeBounties: [],
    minedProblems: [],
    winnerPatterns: [],
    sponsorIntelligence: [],
  };

  const db = getPool();
  if (!db) return empty;

  try {
    await ensureSchema(db);

    const normalizedChains = focusChains.map((chain) => chain.toLowerCase());
    const [recommendations, rejected, problems, knowledge, hackathons, bounties, minedProblems, winnerPatterns, sponsors] = await Promise.all([
      db.query<{
        title: string;
        score: number | null;
        verdict: string;
        created_at: Date;
      }>(
        `select i.title, i.score, i.verdict, r.created_at
        from radar_runs r
        join radar_ideas i
          on i.run_id = r.run_id
          and i.idea_id = r.recommended_idea_id
        order by r.created_at desc
        limit 12`,
      ),
      db.query<{
        title: string;
        score: number | null;
        brutal_objection: string;
        raw_idea: unknown;
        created_at: Date;
      }>(
        `select i.title, i.score, i.brutal_objection, i.raw_idea, r.created_at
        from radar_ideas i
        join radar_runs r on r.run_id = i.run_id
        where i.verdict = 'kill' or i.score < 45
        order by r.created_at desc, i.score asc
        limit 24`,
      ),
      db.query<{
        chain: string;
        problem: string;
        severity: string;
        seen_count: string;
        last_seen_at: Date;
      }>(
        `select
          p.chain,
          p.problem,
          -- severity is text, so max() would sort alphabetically ('medium' > 'low' > 'high').
          case max(case p.severity when 'high' then 3 when 'medium' then 2 when 'low' then 1 else 0 end)
            when 3 then 'high' when 2 then 'medium' when 1 then 'low' else 'medium'
          end as severity,
          count(*) as seen_count,
          max(r.created_at) as last_seen_at
        from radar_problems p
        join radar_runs r on r.run_id = p.run_id
        group by p.chain, p.problem
        order by count(*) desc, max(r.created_at) desc
        limit 16`,
      ),
      db.query<{
        chain: string;
        title: string;
        url: string;
        summary: string;
        importance_score: number;
        problem_signals: unknown;
        published_at: Date | null;
      }>(
        `select chain, title, url, summary, importance_score, problem_signals, published_at
        from knowledge_items
        where ($1::text[] = '{}'::text[] or lower(chain) = any($1::text[]))
        order by importance_score desc, coalesce(published_at, discovered_at) desc
        limit 18`,
        [normalizedChains],
      ),
      db.query<{
        name: string;
        url: string;
        platform: string;
        ends_at: Date | null;
        opportunity_score: number;
        reason: string;
        tags: unknown;
      }>(
        `select name, url, platform, ends_at, opportunity_score, reason, tags
        from hackathon_opportunities
        where (ends_at is null or ends_at > now())
          and online_eligible = true
          and strategic_use = 'target'
        order by opportunity_score desc, ends_at asc nulls last
        limit 24`,
      ),
      db.query<{
        hackathon_name: string;
        hackathon_url: string;
        track_name: string;
        sponsor: string | null;
        prize: string | null;
        required_primitive: string;
        judging_text: string;
        opportunity_score: number;
        tags: unknown;
      }>(
        `select hackathon_name, hackathon_url, track_name, sponsor, prize, required_primitive, judging_text, opportunity_score, tags
        from bounty_tracks
        order by opportunity_score desc, last_checked_at desc
        limit 40`,
      ),
      db.query<{
        chain: string;
        problem: string;
        severity: string;
        evidence_count: number;
        hackathon_angle: string;
        example_urls: unknown;
      }>(
        `select chain, problem, severity, evidence_count, hackathon_angle, example_urls
        from chain_problem_clusters
        where ($1::text[] = '{}'::text[] or lower(chain) = any($1::text[]))
        order by
          case severity when 'high' then 3 when 'medium' then 2 else 1 end desc,
          evidence_count desc,
          updated_at desc
        limit 16`,
        [normalizedChains],
      ),
      db.query<{
        ecosystem: string;
        hackathon: string;
        pattern: string;
        project_archetypes: unknown;
        sponsor_signals: unknown;
        online_presence_signals: unknown;
        build_behavior_signals: unknown;
        confidence: string;
      }>(
        `select ecosystem, hackathon, pattern, project_archetypes, sponsor_signals, online_presence_signals, build_behavior_signals, confidence
        from winner_patterns
        where ($1::text[] = '{}'::text[] or lower(ecosystem) = any($1::text[]) or ecosystem = 'Multi-chain')
        order by
          case confidence when 'high' then 3 when 'medium' then 2 else 1 end desc,
          last_checked_at desc
        limit 16`,
        [normalizedChains],
      ),
      db.query<{
        sponsor: string;
        ecosystem: string;
        apis: unknown;
        what_they_reward: unknown;
        past_winner_examples: unknown;
        current_narratives: unknown;
        confidence: string;
      }>(
        `select sponsor, ecosystem, apis, what_they_reward, past_winner_examples, current_narratives, confidence
        from sponsor_intelligence
        where ($1::text[] = '{}'::text[] or lower(ecosystem) = any($1::text[]) or ecosystem = 'Multi-chain')
        order by
          case confidence when 'high' then 3 when 'medium' then 2 else 1 end desc,
          last_checked_at desc
        limit 18`,
        [normalizedChains],
      ),
    ]);

    return {
      recentRecommendations: recommendations.rows.map((row) => ({
        title: row.title,
        score: row.score,
        verdict: row.verdict,
        createdAt: row.created_at.toISOString(),
      })),
      rejectedIdeas: rejected.rows.map((row) => ({
        title: row.title,
        score: row.score,
        reason: extractRejectedReason(row.raw_idea) || row.brutal_objection,
        createdAt: row.created_at.toISOString(),
      })),
      recurringProblems: problems.rows.map((row) => ({
        chain: row.chain,
        problem: row.problem,
        severity: row.severity,
        seenCount: Number(row.seen_count),
        lastSeenAt: row.last_seen_at.toISOString(),
      })),
      recentKnowledge: knowledge.rows.map((row) => ({
        chain: row.chain,
        title: row.title,
        url: row.url,
        summary: row.summary,
        importanceScore: row.importance_score,
        problemSignals: parseStringArray(row.problem_signals),
        publishedAt: row.published_at?.toISOString() ?? null,
      })),
      activeHackathons: hackathons.rows
        .map((row) => ({
          name: row.name,
          url: row.url,
          platform: row.platform,
          endsAt: row.ends_at?.toISOString() ?? null,
          opportunityScore: row.opportunity_score,
          reason: row.reason,
          tags: parseStringArray(row.tags),
        }))
        .filter((item) => matchesFocus([item.name, item.url, item.reason, ...item.tags], normalizedChains))
        .slice(0, 8),
      activeBounties: bounties.rows
        .map((row) => ({
          hackathonName: row.hackathon_name,
          hackathonUrl: row.hackathon_url,
          trackName: row.track_name,
          sponsor: row.sponsor,
          prize: row.prize,
          requiredPrimitive: row.required_primitive,
          judgingText: row.judging_text,
          opportunityScore: row.opportunity_score,
          tags: parseStringArray(row.tags),
        }))
        .filter((item) =>
          matchesFocus(
            [
              item.hackathonName,
              item.hackathonUrl,
              item.trackName,
              item.sponsor ?? "",
              item.requiredPrimitive,
              item.judgingText,
              ...item.tags,
            ],
            normalizedChains,
          ),
        )
        .slice(0, 12),
      minedProblems: minedProblems.rows.map((row) => ({
        chain: row.chain,
        problem: row.problem,
        severity: row.severity,
        evidenceCount: row.evidence_count,
        hackathonAngle: row.hackathon_angle,
        exampleUrls: parseStringArray(row.example_urls),
      })),
      winnerPatterns: winnerPatterns.rows.map((row) => ({
        ecosystem: row.ecosystem,
        hackathon: row.hackathon,
        pattern: row.pattern,
        projectArchetypes: parseStringArray(row.project_archetypes),
        sponsorSignals: parseStringArray(row.sponsor_signals),
        onlinePresenceSignals: parseStringArray(row.online_presence_signals),
        buildBehaviorSignals: parseStringArray(row.build_behavior_signals),
        confidence: row.confidence,
      })),
      sponsorIntelligence: sponsors.rows.map((row) => ({
        sponsor: row.sponsor,
        ecosystem: row.ecosystem,
        apis: parseStringArray(row.apis),
        whatTheyReward: parseStringArray(row.what_they_reward),
        pastWinnerExamples: parseStringArray(row.past_winner_examples),
        currentNarratives: parseStringArray(row.current_narratives),
        confidence: row.confidence,
      })),
    };
  } catch {
    return empty;
  }
}

export async function getKnowledgeStats(): Promise<KnowledgeStat[]> {
  const db = getPool();
  if (!db) return [];

  await ensureSchema(db);
  const result = await db.query<{
    chain: string;
    count: string;
    avg_importance: string | null;
    latest_at: Date | null;
  }>(
    `select
      chain,
      count(*) as count,
      avg(importance_score)::numeric(10,2) as avg_importance,
      max(coalesce(published_at, discovered_at)) as latest_at
    from knowledge_items
    group by chain
    order by count(*) desc, chain asc`,
  );

  return result.rows.map((row) => ({
    chain: row.chain,
    count: Number(row.count),
    avgImportance: row.avg_importance === null ? 0 : Number(row.avg_importance),
    latestAt: row.latest_at?.toISOString() ?? null,
  }));
}

export async function persistHackathonOpportunities(items: HackathonOpportunity[]): Promise<number> {
  const db = getPool();
  if (!db || !items.length) return 0;
  await ensureSchema(db);

  let stored = 0;
  const client = await db.connect();
  try {
    await client.query("begin");
    for (const item of items) {
      await client.query(
        `insert into hackathon_opportunities (
          id, name, url, platform, source, description, starts_at, ends_at, mode, event_type,
          online_eligible, strategic_use, location, prize_pool, chains, tags, opportunity_score,
          reason, discovered_at, last_checked_at
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
        on conflict (id) do update set
          name = excluded.name,
          url = excluded.url,
          platform = excluded.platform,
          source = excluded.source,
          description = excluded.description,
          starts_at = excluded.starts_at,
          ends_at = excluded.ends_at,
          mode = excluded.mode,
          event_type = excluded.event_type,
          online_eligible = excluded.online_eligible,
          strategic_use = excluded.strategic_use,
          location = excluded.location,
          prize_pool = excluded.prize_pool,
          chains = excluded.chains,
          tags = excluded.tags,
          opportunity_score = excluded.opportunity_score,
          reason = excluded.reason,
          last_checked_at = excluded.last_checked_at`,
        [
          item.id,
          item.name,
          item.url,
          item.platform,
          item.source,
          item.description,
          item.startsAt,
          item.endsAt,
          item.mode,
          item.eventType,
          item.onlineEligible,
          item.strategicUse,
          item.location,
          item.prizePool,
          json(item.chains),
          json(item.tags),
          item.opportunityScore,
          item.reason,
          item.discoveredAt,
          item.lastCheckedAt,
        ],
      );
      stored += 1;
    }
    await client.query("commit");
    return stored;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function replaceHackathonOpportunities(items: HackathonOpportunity[]): Promise<number> {
  const db = getPool();
  if (!db) return 0;
  await ensureSchema(db);
  await db.query("delete from hackathon_opportunities");
  return persistHackathonOpportunities(items);
}

export async function listTopHackathons(limit = 8): Promise<HackathonOpportunity[]> {
  const db = getPool();
  if (!db) return [];
  await ensureSchema(db);

  const result = await db.query<{
    id: string;
    name: string;
    url: string;
    platform: HackathonOpportunity["platform"];
    source: string;
    description: string;
    starts_at: Date | null;
    ends_at: Date | null;
    mode: HackathonOpportunity["mode"];
    event_type: HackathonOpportunity["eventType"];
    online_eligible: boolean;
    strategic_use: HackathonOpportunity["strategicUse"];
    location: string | null;
    prize_pool: string | null;
    chains: unknown;
    tags: unknown;
    opportunity_score: number;
    reason: string;
    discovered_at: Date;
    last_checked_at: Date;
  }>(
    `select
      id, name, url, platform, source, description, starts_at, ends_at, mode, event_type,
      online_eligible, strategic_use, location, prize_pool, chains, tags, opportunity_score,
      reason, discovered_at, last_checked_at
    from hackathon_opportunities
    where (ends_at is null or ends_at > now())
      and online_eligible = true
      and strategic_use = 'target'
      and lower(name) not in ('ethglobal.com', 'events', 'upcoming', 'past')
      and lower(name) !~ '(superteamblack|leaderboard|sponsor$|themes$)'
      and url !~* '\\.(png|jpg|jpeg|gif|webp|svg|ico)(\\?|$)'
      and url !~* 'hackathons\\.solana\\.com/?$'
      and url !~* 'hackathons\\.solana\\.com/(hackathons|themes)/?$'
      and url !~* 'superteamblack\\.com'
      and url ~* '(hack|devpost|ethglobal|dorahacks|colosseum|encode|superteam|bounty|earn|event)'
    order by opportunity_score desc, ends_at asc nulls last
    limit $1`,
    [Math.max(1, Math.min(30, limit))],
  );

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    url: row.url,
    platform: row.platform,
    source: row.source,
    description: row.description,
    startsAt: row.starts_at?.toISOString() ?? null,
    endsAt: row.ends_at?.toISOString() ?? null,
    mode: row.mode,
    eventType: row.event_type,
    onlineEligible: row.online_eligible,
    strategicUse: row.strategic_use,
    location: row.location,
    prizePool: row.prize_pool,
    chains: parseStringArray(row.chains),
    tags: parseStringArray(row.tags),
    opportunityScore: row.opportunity_score,
    reason: row.reason,
    discoveredAt: row.discovered_at.toISOString(),
    lastCheckedAt: row.last_checked_at.toISOString(),
  }));
}

export async function replaceBountyTracks(items: BountyTrack[]): Promise<number> {
  const db = getPool();
  if (!db) return 0;
  await ensureSchema(db);
  await db.query("delete from bounty_tracks");
  return persistBountyTracks(items);
}

export async function persistBountyTracks(items: BountyTrack[]): Promise<number> {
  const db = getPool();
  if (!db || !items.length) return 0;
  await ensureSchema(db);
  let stored = 0;
  const client = await db.connect();
  try {
    await client.query("begin");
    for (const item of items) {
      await client.query(
        `insert into bounty_tracks (
          id, hackathon_name, hackathon_url, platform, track_name, sponsor, prize,
          required_primitive, judging_text, raw_text, tags, opportunity_score, discovered_at, last_checked_at
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
        on conflict (id) do update set
          hackathon_name = excluded.hackathon_name,
          hackathon_url = excluded.hackathon_url,
          platform = excluded.platform,
          track_name = excluded.track_name,
          sponsor = excluded.sponsor,
          prize = excluded.prize,
          required_primitive = excluded.required_primitive,
          judging_text = excluded.judging_text,
          raw_text = excluded.raw_text,
          tags = excluded.tags,
          opportunity_score = excluded.opportunity_score,
          last_checked_at = excluded.last_checked_at`,
        [
          item.id,
          item.hackathonName,
          item.hackathonUrl,
          item.platform,
          item.trackName,
          item.sponsor,
          item.prize,
          item.requiredPrimitive,
          item.judgingText,
          cleanText(item.rawText),
          json(item.tags),
          item.opportunityScore,
          item.discoveredAt,
          item.lastCheckedAt,
        ],
      );
      stored += 1;
    }
    await client.query("commit");
    return stored;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function listTopBountyTracks(limit = 12): Promise<BountyTrack[]> {
  const db = getPool();
  if (!db) return [];
  await ensureSchema(db);
  const result = await db.query<{
    id: string;
    hackathon_name: string;
    hackathon_url: string;
    platform: string;
    track_name: string;
    sponsor: string | null;
    prize: string | null;
    required_primitive: string;
    judging_text: string;
    raw_text: string;
    tags: unknown;
    opportunity_score: number;
    discovered_at: Date;
    last_checked_at: Date;
  }>(
    `select *
    from bounty_tracks
    order by opportunity_score desc, last_checked_at desc
    limit $1`,
    [Math.max(1, Math.min(50, limit))],
  );

  return result.rows.map((row) => ({
    id: row.id,
    hackathonName: row.hackathon_name,
    hackathonUrl: row.hackathon_url,
    platform: row.platform,
    trackName: row.track_name,
    sponsor: row.sponsor,
    prize: row.prize,
    requiredPrimitive: row.required_primitive,
    judgingText: row.judging_text,
    rawText: row.raw_text,
    tags: parseStringArray(row.tags),
    opportunityScore: row.opportunity_score,
    discoveredAt: row.discovered_at.toISOString(),
    lastCheckedAt: row.last_checked_at.toISOString(),
  }));
}

export async function persistProblemMiningResult(evidence: ProblemEvidence[], clusters: ChainProblemCluster[]): Promise<number> {
  const db = getPool();
  if (!db) return 0;
  await ensureSchema(db);

  const client = await db.connect();
  try {
    await client.query("begin");

    for (const item of evidence) {
      await client.query(
        `insert into problem_evidence (
          id, chain, source_type, source_name, title, url, body, tags, created_at, discovered_at
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        on conflict (id) do update set
          body = excluded.body,
          tags = excluded.tags,
          discovered_at = excluded.discovered_at`,
        [
          item.id,
          item.chain,
          item.sourceType,
          item.sourceName,
          item.title,
          item.url,
          cleanText(item.body),
          json(item.tags),
          item.createdAt,
          item.discoveredAt,
        ],
      );
    }

    for (const cluster of clusters) {
      await client.query(
        `insert into chain_problem_clusters (
          id, chain, category, problem, summary, severity, evidence_count, sources, example_urls, hackathon_angle, updated_at
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        on conflict (id) do update set
          problem = excluded.problem,
          summary = excluded.summary,
          severity = excluded.severity,
          evidence_count = excluded.evidence_count,
          sources = excluded.sources,
          example_urls = excluded.example_urls,
          hackathon_angle = excluded.hackathon_angle,
          updated_at = excluded.updated_at`,
        [
          cluster.id,
          cluster.chain,
          cluster.category,
          cluster.problem,
          cluster.summary,
          cluster.severity,
          cluster.evidenceCount,
          json(cluster.sources),
          json(cluster.exampleUrls),
          cluster.hackathonAngle,
          cluster.updatedAt,
        ],
      );
    }

    await client.query("commit");
    return clusters.length;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function listTopProblemClusters(limit = 16): Promise<ChainProblemCluster[]> {
  const db = getPool();
  if (!db) return [];
  await ensureSchema(db);

  const result = await db.query<{
    id: string;
    chain: string;
    category: string;
    problem: string;
    summary: string;
    severity: "low" | "medium" | "high";
    evidence_count: number;
    sources: unknown;
    example_urls: unknown;
    hackathon_angle: string;
    updated_at: Date;
  }>(
    `with ranked as (
      select *,
        row_number() over (
          partition by chain
          order by
            case severity when 'high' then 3 when 'medium' then 2 else 1 end desc,
            evidence_count desc,
            updated_at desc
        ) as chain_rank
      from chain_problem_clusters
    )
    select *
    from ranked
    where chain_rank <= 4
    order by
      case severity when 'high' then 3 when 'medium' then 2 else 1 end desc,
      evidence_count desc,
      updated_at desc
    limit $1`,
    [Math.max(1, Math.min(60, limit))],
  );

  return result.rows.map((row) => ({
    id: row.id,
    chain: row.chain,
    category: row.category,
    problem: row.problem,
    summary: row.summary,
    severity: row.severity,
    evidenceCount: row.evidence_count,
    sources: parseStringArray(row.sources),
    exampleUrls: parseStringArray(row.example_urls),
    hackathonAngle: row.hackathon_angle,
    updatedAt: row.updated_at.toISOString(),
  }));
}

export async function persistWinnerPatterns(patterns: WinnerPattern[]): Promise<number> {
  const db = getPool();
  if (!db || !patterns.length) return 0;
  await ensureSchema(db);

  let stored = 0;
  const client = await db.connect();
  try {
    await client.query("begin");
    for (const pattern of patterns) {
      await client.query(
        `insert into winner_patterns (
          id, ecosystem, hackathon, year, event_date, source_url, pattern, project_archetypes,
          sponsor_signals, online_presence_signals, build_behavior_signals, winner_examples,
          confidence, discovered_at, last_checked_at
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
        on conflict (id) do update set
          event_date = excluded.event_date,
          pattern = excluded.pattern,
          project_archetypes = excluded.project_archetypes,
          sponsor_signals = excluded.sponsor_signals,
          online_presence_signals = excluded.online_presence_signals,
          build_behavior_signals = excluded.build_behavior_signals,
          winner_examples = excluded.winner_examples,
          confidence = excluded.confidence,
          last_checked_at = excluded.last_checked_at`,
        [
          pattern.id,
          pattern.ecosystem,
          pattern.hackathon,
          pattern.year,
          pattern.eventDate,
          pattern.sourceUrl,
          pattern.pattern,
          json(pattern.projectArchetypes),
          json(pattern.sponsorSignals),
          json(pattern.onlinePresenceSignals),
          json(pattern.buildBehaviorSignals),
          json(pattern.winnerExamples),
          pattern.confidence,
          pattern.discoveredAt,
          pattern.lastCheckedAt,
        ],
      );
      stored += 1;
    }
    await client.query("commit");
    return stored;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function listWinnerPatterns(limit = 16): Promise<WinnerPattern[]> {
  const db = getPool();
  if (!db) return [];
  await ensureSchema(db);

  const result = await db.query<{
    id: string;
    ecosystem: WinnerPattern["ecosystem"];
    hackathon: string;
    year: number | null;
    event_date: Date | null;
    source_url: string;
    pattern: string;
    project_archetypes: unknown;
    sponsor_signals: unknown;
    online_presence_signals: unknown;
    build_behavior_signals: unknown;
    winner_examples: unknown;
    confidence: WinnerPattern["confidence"];
    discovered_at: Date;
    last_checked_at: Date;
  }>(
    `select *
    from winner_patterns
    order by
      case confidence when 'high' then 3 when 'medium' then 2 else 1 end desc,
      last_checked_at desc
    limit $1`,
    [Math.max(1, Math.min(60, limit))],
  );

  return result.rows.map((row) => ({
    id: row.id,
    ecosystem: row.ecosystem,
    hackathon: row.hackathon,
    year: row.year,
    eventDate: row.event_date?.toISOString() ?? null,
    sourceUrl: row.source_url,
    pattern: row.pattern,
    projectArchetypes: parseStringArray(row.project_archetypes),
    sponsorSignals: parseStringArray(row.sponsor_signals),
    onlinePresenceSignals: parseStringArray(row.online_presence_signals),
    buildBehaviorSignals: parseStringArray(row.build_behavior_signals),
    winnerExamples: parseStringArray(row.winner_examples),
    confidence: row.confidence,
    discoveredAt: row.discovered_at.toISOString(),
    lastCheckedAt: row.last_checked_at.toISOString(),
  }));
}

export async function persistSponsorIntelligence(items: SponsorIntelligence[]): Promise<number> {
  const db = getPool();
  if (!db || !items.length) return 0;
  await ensureSchema(db);
  let stored = 0;
  const client = await db.connect();
  try {
    await client.query("begin");
    for (const item of items) {
      await client.query(
        `insert into sponsor_intelligence (
          id, sponsor, ecosystem, apis, what_they_reward, past_winner_examples,
          docs_or_blog_sources, current_narratives, confidence, discovered_at, last_checked_at
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        on conflict (id) do update set
          apis = excluded.apis,
          what_they_reward = excluded.what_they_reward,
          past_winner_examples = excluded.past_winner_examples,
          docs_or_blog_sources = excluded.docs_or_blog_sources,
          current_narratives = excluded.current_narratives,
          confidence = excluded.confidence,
          last_checked_at = excluded.last_checked_at`,
        [
          item.id,
          item.sponsor,
          item.ecosystem,
          json(item.apis),
          json(item.whatTheyReward),
          json(item.pastWinnerExamples),
          json(item.docsOrBlogSources),
          json(item.currentNarratives),
          item.confidence,
          item.discoveredAt,
          item.lastCheckedAt,
        ],
      );
      stored += 1;
    }
    await client.query("commit");
    return stored;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function listSponsorIntelligence(limit = 18): Promise<SponsorIntelligence[]> {
  const db = getPool();
  if (!db) return [];
  await ensureSchema(db);
  const result = await db.query<{
    id: string;
    sponsor: string;
    ecosystem: SponsorIntelligence["ecosystem"];
    apis: unknown;
    what_they_reward: unknown;
    past_winner_examples: unknown;
    docs_or_blog_sources: unknown;
    current_narratives: unknown;
    confidence: SponsorIntelligence["confidence"];
    discovered_at: Date;
    last_checked_at: Date;
  }>(
    `select *
    from sponsor_intelligence
    order by
      case confidence when 'high' then 3 when 'medium' then 2 else 1 end desc,
      last_checked_at desc
    limit $1`,
    [Math.max(1, Math.min(60, limit))],
  );

  return result.rows.map((row) => ({
    id: row.id,
    sponsor: row.sponsor,
    ecosystem: row.ecosystem,
    apis: parseStringArray(row.apis),
    whatTheyReward: parseStringArray(row.what_they_reward),
    pastWinnerExamples: parseStringArray(row.past_winner_examples),
    docsOrBlogSources: parseStringArray(row.docs_or_blog_sources),
    currentNarratives: parseStringArray(row.current_narratives),
    confidence: row.confidence,
    discoveredAt: row.discovered_at.toISOString(),
    lastCheckedAt: row.last_checked_at.toISOString(),
  }));
}

function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function matchesFocus(values: string[], normalizedChains: string[]): boolean {
  if (!normalizedChains.length) return true;
  const haystack = values.join(" ").toLowerCase();
  const aliases: Record<string, string[]> = {
    ethereum: ["ethereum", "ethglobal", "ethonline", "evm", "1inch", "uniswap", "worldcoin", "polygon", "chainlink"],
    eth: ["ethereum", "ethglobal", "ethonline", "evm", "1inch", "uniswap"],
    solana: ["solana", "superteam", "colosseum", "spl", "anchor", "metaplex", "meteora", "jupiter", "helius"],
    base: ["base", "coinbase", "onchainkit", "farcaster", "mini app", "smart wallet"],
    monad: ["monad", "parallel evm"],
  };
  return normalizedChains.some((chain) => {
    const terms = aliases[chain] ?? [chain];
    return terms.some((term) => haystack.includes(term));
  });
}

function extractRejectedReason(rawIdea: unknown): string {
  if (!rawIdea || typeof rawIdea !== "object") return "";
  const record = rawIdea as Record<string, unknown>;
  const reasons = record.whyShouldNotWin;
  if (!Array.isArray(reasons)) return "";
  const first = reasons.find((reason): reason is string => typeof reason === "string" && reason.trim().length > 0);
  return first?.trim() ?? "";
}

async function ensureSchema(db: Pool): Promise<void> {
  if (schemaReady) return;

  await db.query(`
    create table if not exists radar_runs (
      run_id text primary key,
      created_at timestamptz not null,
      recommended_idea_id text,
      brutal_summary text not null,
      inputs jsonb not null,
      environment jsonb not null,
      models jsonb not null,
      warnings jsonb not null,
      raw_result jsonb not null
    );

    create table if not exists radar_sources (
      run_id text not null references radar_runs(run_id) on delete cascade,
      source_id text not null,
      title text not null,
      url text not null,
      kind text not null,
      chains jsonb not null,
      topics jsonb not null,
      weight double precision not null,
      discovery text,
      ok boolean not null,
      status integer,
      content_type text,
      text text not null,
      error text,
      primary key (run_id, source_id)
    );

    create table if not exists radar_problems (
      run_id text not null references radar_runs(run_id) on delete cascade,
      ordinal integer not null,
      chain text not null,
      problem text not null,
      evidence text not null,
      source_url text not null,
      opportunity text not null,
      severity text not null,
      primary key (run_id, ordinal)
    );

    create table if not exists radar_ideas (
      run_id text not null references radar_runs(run_id) on delete cascade,
      idea_id text not null,
      rank integer not null,
      title text not null,
      one_liner text not null,
      score integer not null,
      verdict text not null,
      judge_votes jsonb not null,
      target_chains jsonb not null,
      target_sponsors jsonb not null,
      crypto_necessity text not null,
      sponsor_fit text not null,
      novelty text not null,
      crowdedness text not null,
      evidence_strength text not null,
      judge_risk text not null,
      brutal_objection text not null,
      sharpened_version text not null,
      raw_idea jsonb not null,
      primary key (run_id, idea_id)
    );

    create table if not exists knowledge_items (
      id text primary key,
      chain text not null,
      source_name text not null,
      source_type text not null,
      title text not null,
      url text not null,
      published_at timestamptz,
      discovered_at timestamptz not null,
      last_checked_at timestamptz not null,
      summary text not null,
      problem_signals jsonb not null,
      opportunity_signals jsonb not null,
      importance_score integer not null,
      raw_text text not null
    );

    create table if not exists hackathon_opportunities (
      id text primary key,
      name text not null,
      url text not null,
      platform text not null,
      source text not null,
      description text not null,
      starts_at timestamptz,
      ends_at timestamptz,
      mode text not null,
      event_type text not null default 'unknown',
      online_eligible boolean not null default false,
      strategic_use text not null default 'trend',
      location text,
      prize_pool text,
      chains jsonb not null,
      tags jsonb not null,
      opportunity_score integer not null,
      reason text not null,
      discovered_at timestamptz not null,
      last_checked_at timestamptz not null
    );

    create table if not exists bounty_tracks (
      id text primary key,
      hackathon_name text not null,
      hackathon_url text not null,
      platform text not null,
      track_name text not null,
      sponsor text,
      prize text,
      required_primitive text not null,
      judging_text text not null,
      raw_text text not null,
      tags jsonb not null,
      opportunity_score integer not null,
      discovered_at timestamptz not null,
      last_checked_at timestamptz not null
    );

    alter table hackathon_opportunities add column if not exists event_type text not null default 'unknown';
    alter table hackathon_opportunities add column if not exists online_eligible boolean not null default false;
    alter table hackathon_opportunities add column if not exists strategic_use text not null default 'trend';

    create table if not exists problem_evidence (
      id text primary key,
      chain text not null,
      source_type text not null,
      source_name text not null,
      title text not null,
      url text not null,
      body text not null,
      tags jsonb not null,
      created_at timestamptz,
      discovered_at timestamptz not null
    );

    create table if not exists chain_problem_clusters (
      id text primary key,
      chain text not null,
      category text not null,
      problem text not null,
      summary text not null,
      severity text not null,
      evidence_count integer not null,
      sources jsonb not null,
      example_urls jsonb not null,
      hackathon_angle text not null,
      updated_at timestamptz not null
    );

    create table if not exists winner_patterns (
      id text primary key,
      ecosystem text not null,
      hackathon text not null,
      year integer,
      event_date timestamptz,
      source_url text not null,
      pattern text not null,
      project_archetypes jsonb not null,
      sponsor_signals jsonb not null,
      online_presence_signals jsonb not null,
      build_behavior_signals jsonb not null,
      winner_examples jsonb not null,
      confidence text not null,
      discovered_at timestamptz not null,
      last_checked_at timestamptz not null
    );

    create table if not exists sponsor_intelligence (
      id text primary key,
      sponsor text not null,
      ecosystem text not null,
      apis jsonb not null,
      what_they_reward jsonb not null,
      past_winner_examples jsonb not null,
      docs_or_blog_sources jsonb not null,
      current_narratives jsonb not null,
      confidence text not null,
      discovered_at timestamptz not null,
      last_checked_at timestamptz not null
    );

    alter table winner_patterns add column if not exists event_date timestamptz;

    create index if not exists radar_runs_created_at_idx on radar_runs(created_at desc);
    create index if not exists radar_ideas_score_idx on radar_ideas(score desc);
    create index if not exists radar_sources_url_idx on radar_sources(url);
    create index if not exists knowledge_items_chain_idx on knowledge_items(lower(chain));
    create index if not exists knowledge_items_importance_idx on knowledge_items(importance_score desc);
    create index if not exists knowledge_items_published_idx on knowledge_items(published_at desc);
    create index if not exists hackathon_opportunities_score_idx on hackathon_opportunities(opportunity_score desc);
    create index if not exists hackathon_opportunities_ends_at_idx on hackathon_opportunities(ends_at asc);
    create index if not exists hackathon_opportunities_online_idx on hackathon_opportunities(online_eligible, strategic_use);
    create index if not exists bounty_tracks_score_idx on bounty_tracks(opportunity_score desc);
    create index if not exists bounty_tracks_hackathon_idx on bounty_tracks(hackathon_url);
    create index if not exists problem_evidence_chain_idx on problem_evidence(lower(chain));
    create index if not exists problem_evidence_created_idx on problem_evidence(created_at desc);
    create index if not exists chain_problem_clusters_rank_idx on chain_problem_clusters(severity, evidence_count desc);
    create index if not exists winner_patterns_ecosystem_idx on winner_patterns(lower(ecosystem));
    create index if not exists winner_patterns_confidence_idx on winner_patterns(confidence, last_checked_at desc);
    create index if not exists winner_patterns_event_date_idx on winner_patterns(event_date desc);
    create index if not exists sponsor_intelligence_ecosystem_idx on sponsor_intelligence(lower(ecosystem));
    create index if not exists sponsor_intelligence_confidence_idx on sponsor_intelligence(confidence, last_checked_at desc);
  `);

  schemaReady = true;
}
