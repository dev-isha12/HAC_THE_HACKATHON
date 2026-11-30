import { Pool } from "pg";
import type { RadarResult } from "./types";

let pool: Pool | null = null;
let schemaReady = false;

export function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function getPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL?.trim();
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
        JSON.stringify(result.inputs),
        JSON.stringify(result.environment),
        JSON.stringify(result.model),
        JSON.stringify(result.warnings),
        JSON.stringify(result),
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
          JSON.stringify(source.chains),
          JSON.stringify(source.topics),
          source.weight,
          source.discovery ?? null,
          source.ok,
          source.status ?? null,
          source.contentType ?? null,
          source.text,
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
          JSON.stringify(idea.judgeVotes),
          JSON.stringify(idea.targetChains),
          JSON.stringify(idea.targetSponsors),
          idea.cryptoNecessity,
          idea.sponsorFit,
          idea.novelty,
          idea.crowdedness,
          idea.evidenceStrength,
          idea.judgeRisk,
          idea.brutalJudgeObjection,
          idea.sharpenedVersion,
          JSON.stringify(idea),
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

    create index if not exists radar_runs_created_at_idx on radar_runs(created_at desc);
    create index if not exists radar_ideas_score_idx on radar_ideas(score desc);
    create index if not exists radar_sources_url_idx on radar_sources(url);
  `);

  schemaReady = true;
}
