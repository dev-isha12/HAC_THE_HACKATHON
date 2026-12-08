// Validate an event dataset folder and (with --write) load it into Postgres sniper_* tables.
//
//   node scripts/sniper/load-dataset.mjs data/ethglobal/cannes2026           # validate only
//   node scripts/sniper/load-dataset.mjs data/ethglobal/cannes2026 --write   # validate + load
//
// Uses SNIPER_DATABASE_URL if set, otherwise DATABASE_URL (from the environment or .env.local).
// Loading replaces that event's rows inside one transaction, so a failure leaves the old rows intact.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import pg from "pg";
import { readEventDataset, validateEventDataset } from "./dataset.mjs";

export const SNIPER_SCHEMA_SQL = `
create table if not exists sniper_events (
  id text primary key,
  name text not null,
  platform text not null,
  format text not null check (format in ('irl', 'online')),
  start_date date not null,
  end_date date not null,
  url text not null,
  split text not null check (split in ('dev', 'test')),
  partner_prize_limit integer,
  submission_count integer,
  captured_at timestamptz not null,
  loaded_at timestamptz not null default now()
);

create table if not exists sniper_tracks (
  id text primary key,
  event_id text not null references sniper_events(id) on delete cascade,
  sponsor text not null,
  title text not null,
  total_usd numeric,
  places jsonb not null default '[]'::jsonb,
  winner_slots integer,
  requirement_text text not null default '',
  judging_text text not null default '',
  source_url text not null,
  captured_at timestamptz not null,
  source_phase text not null check (source_phase in ('pre-event', 'post-event'))
);

create table if not exists sniper_submissions (
  id text primary key,
  event_id text not null references sniper_events(id) on delete cascade,
  name text not null,
  url text not null,
  tagline text not null default '',
  description text not null default '',
  how_its_made text not null default '',
  source_url text not null,
  captured_at timestamptz not null
);

create table if not exists sniper_submission_sponsors (
  submission_id text not null references sniper_submissions(id) on delete cascade,
  sponsor text not null,
  primary key (submission_id, sponsor)
);

create table if not exists sniper_awards (
  id bigserial primary key,
  event_id text not null references sniper_events(id) on delete cascade,
  submission_id text not null references sniper_submissions(id) on delete cascade,
  kind text not null check (kind in ('partner_prize', 'finalist', 'main_prize')),
  track_id text references sniper_tracks(id) on delete set null,
  sponsor text,
  label text not null default '',
  amount_usd numeric,
  source_url text not null,
  captured_at timestamptz not null
);

create index if not exists sniper_tracks_event_idx on sniper_tracks(event_id);
create index if not exists sniper_submissions_event_idx on sniper_submissions(event_id);
create index if not exists sniper_awards_event_idx on sniper_awards(event_id);
create index if not exists sniper_awards_track_idx on sniper_awards(track_id);
create index if not exists sniper_submission_sponsors_sponsor_idx on sniper_submission_sponsors(lower(sponsor));
`;

export async function loadEventDataset(client, dataset) {
  const { event, tracks, submissions, awards } = dataset;
  await client.query("begin");
  try {
    await client.query(SNIPER_SCHEMA_SQL);
    // Cascades to tracks, submissions, sponsors and awards for this event.
    await client.query("delete from sniper_events where id = $1", [event.id]);

    await client.query(
      `insert into sniper_events (id, name, platform, format, start_date, end_date, url, split, partner_prize_limit, submission_count, captured_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        event.id,
        event.name,
        event.platform,
        event.format,
        event.startDate,
        event.endDate,
        event.url,
        event.split,
        event.partnerPrizeLimit ?? null,
        event.submissionCount ?? null,
        event.capturedAt,
      ],
    );

    for (const track of tracks) {
      await client.query(
        `insert into sniper_tracks (id, event_id, sponsor, title, total_usd, places, winner_slots, requirement_text, judging_text, source_url, captured_at, source_phase)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          track.id,
          event.id,
          track.sponsor,
          track.title,
          track.totalUsd ?? null,
          JSON.stringify(track.places ?? []),
          track.winnerSlots ?? null,
          track.requirementText ?? "",
          track.judgingText ?? "",
          track.source.url,
          track.source.capturedAt,
          track.source.phase,
        ],
      );
    }

    for (const submission of submissions) {
      await client.query(
        `insert into sniper_submissions (id, event_id, name, url, tagline, description, how_its_made, source_url, captured_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          submission.id,
          event.id,
          submission.name,
          submission.url,
          submission.tagline ?? "",
          submission.description ?? "",
          submission.howItsMade ?? "",
          submission.source.url,
          submission.source.capturedAt,
        ],
      );
      for (const sponsor of new Set(submission.sponsorsUsed.map((name) => name.trim()))) {
        await client.query("insert into sniper_submission_sponsors (submission_id, sponsor) values ($1, $2)", [submission.id, sponsor]);
      }
    }

    for (const award of awards) {
      await client.query(
        `insert into sniper_awards (event_id, submission_id, kind, track_id, sponsor, label, amount_usd, source_url, captured_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          event.id,
          award.submissionId,
          award.kind,
          award.trackId ?? null,
          award.sponsor ?? null,
          award.label ?? "",
          award.amountUsd ?? null,
          award.source.url,
          award.source.capturedAt,
        ],
      );
    }

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
  return { tracks: tracks.length, submissions: submissions.length, awards: awards.length };
}

export function createPool(connectionString) {
  return new pg.Pool({
    connectionString,
    ssl: process.env.DATABASE_SSL === "false" ? false : true,
    max: 1,
  });
}

function loadEnvFile() {
  for (const file of [".env.local", ".env"]) {
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const value = match[2].replace(/^['"]|['"]$/g, "");
      if (!process.env[match[1]]) process.env[match[1]] = value;
    }
  }
}

async function main() {
  const dir = process.argv[2];
  const write = process.argv.includes("--write");
  if (!dir) {
    console.error("Usage: node scripts/sniper/load-dataset.mjs <event-folder> [--write]");
    process.exit(2);
  }

  const dataset = readEventDataset(dir);
  const { errors, warnings } = validateEventDataset(dataset);
  console.log(`${dataset.event?.id ?? dir}: ${dataset.tracks.length} tracks, ${dataset.submissions.length} submissions, ${dataset.awards.length} awards`);
  for (const warning of warnings) console.log(`  warning: ${warning}`);
  for (const error of errors) console.log(`  ERROR: ${error}`);
  if (errors.length) {
    console.log(`Not loaded: ${errors.length} error(s).`);
    process.exit(1);
  }
  if (!write) {
    console.log("Valid. Dry run only; pass --write to load into Postgres.");
    return;
  }

  loadEnvFile();
  const connectionString = process.env.SNIPER_DATABASE_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("No SNIPER_DATABASE_URL or DATABASE_URL set.");
    process.exit(1);
  }
  const pool = createPool(connectionString);
  const client = await pool.connect();
  try {
    const counts = await loadEventDataset(client, dataset);
    console.log(`Loaded ${dataset.event.id}: ${counts.tracks} tracks, ${counts.submissions} submissions, ${counts.awards} awards.`);
  } finally {
    client.release();
    await pool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
