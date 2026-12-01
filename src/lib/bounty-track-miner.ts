import { createHash } from "node:crypto";
import { fetchSources } from "./fetch-sources";
import { getRealEnv } from "./env";
import { getOpenAiBaseUrl, getOpenAiModel } from "./openai";
import { listTopBountyTracks, listTopHackathons, replaceBountyTracks } from "./database";
import type { BountyRefreshResult, BountyTrack, FetchedSource, HackathonOpportunity, SourceSeed } from "./types";

type ExtractedTrack = {
  trackName: string;
  sponsor: string | null;
  prize: string | null;
  requiredPrimitive: string;
  judgingText: string;
  rawText: string;
  tags: string[];
  opportunityScore: number;
};

export async function refreshBountyTracks(): Promise<BountyRefreshResult> {
  const runId = `bounties-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const warnings: string[] = [];
  const hackathons = await listTopHackathons(12);
  const seeds = hackathons.map(
    (hackathon): SourceSeed => ({
      id: hackathon.id,
      title: hackathon.name,
      url: hackathon.url,
      kind: "hackathon",
      chains: hackathon.chains,
      topics: ["bounty-track-miner"],
      weight: hackathon.opportunityScore / 100,
      discovery: hackathon.platform === "Jina" ? "jina" : "seed",
    }),
  );
  const fetched = await fetchSources(seeds);
  const hackathonByUrl = new Map(hackathons.map((hackathon) => [normalizeUrl(hackathon.url), hackathon]));
  const tracks: BountyTrack[] = [];

  for (const source of fetched) {
    const hackathon = hackathonByUrl.get(normalizeUrl(source.url));
    if (!hackathon) continue;
    const extracted = await extractTracks(hackathon, source, warnings);
    tracks.push(...extracted.map((track) => toBountyTrack(hackathon, track)));
  }

  const stored = await replaceBountyTracks(dedupeTracks(tracks).slice(0, 60));
  const top = await listTopBountyTracks(12);

  return {
    runId,
    hackathonsScanned: hackathons.length,
    tracksFound: tracks.length,
    tracksStored: stored,
    top,
    warnings,
  };
}

async function extractTracks(hackathon: HackathonOpportunity, source: FetchedSource, warnings: string[]): Promise<ExtractedTrack[]> {
  const heuristic = heuristicExtractTracks(hackathon, source);
  const apiKey = getRealEnv("AZURE_OPENAI_API_KEY") || getRealEnv("OPENAI_API_KEY");
  if (!apiKey || source.text.length < 500) return heuristic;

  try {
    const response = await fetch(`${getOpenAiBaseUrl()}/chat/completions`, {
      method: "POST",
      signal: AbortSignal.timeout(120_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: getOpenAiModel(),
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Extract exact hackathon bounty tracks and judging criteria. Be literal. Do not invent sponsors, prizes, or requirements. Return strict JSON.",
          },
          {
            role: "user",
            content: `Hackathon:
name: ${hackathon.name}
url: ${hackathon.url}
platform: ${hackathon.platform}
description: ${hackathon.description}

Page text:
${source.text.slice(0, 8_000)}

Return JSON:
{
  "tracks": [
    {
      "trackName": "exact track/bounty/main track name",
      "sponsor": "sponsor or null",
      "prize": "prize or null",
      "requiredPrimitive": "specific API/protocol/primitive required, or 'unknown from current sources'",
      "judgingText": "verbatim-ish judging/what-to-build text",
      "rawText": "short source excerpt",
      "tags": ["..."],
      "opportunityScore": 0-100
    }
  ]
}`,
          },
        ],
      }),
    });
    if (!response.ok) {
      warnings.push(`Bounty extraction failed for ${hackathon.name}: HTTP ${response.status}`);
      return heuristic;
    }
    const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = json.choices?.[0]?.message?.content;
    if (!content) return heuristic;
    const parsed = JSON.parse(content) as { tracks?: ExtractedTrack[] };
    const tracks = Array.isArray(parsed.tracks) ? parsed.tracks : [];
    return tracks.length ? tracks.map((track) => normalizeExtractedTrack(track, hackathon)) : heuristic;
  } catch (error) {
    warnings.push(`Bounty extraction failed for ${hackathon.name}: ${error instanceof Error ? error.message : "unknown error"}`);
    return heuristic;
  }
}

function heuristicExtractTracks(hackathon: HackathonOpportunity, source: FetchedSource): ExtractedTrack[] {
  const text = `${hackathon.description}\n${source.text}`.replace(/\s+/g, " ");
  const tracks: ExtractedTrack[] = [];
  const mainTrack = extractSection(text, "Main track", ["Sponsor bounties", "Partners", "How to win", "Timeline"]);
  if (mainTrack || /main track/i.test(text)) {
    tracks.push({
      trackName: "Main track",
      sponsor: hackathon.platform === "Other" && hackathon.chains.includes("Solana") ? "Solana Foundation" : null,
      prize: hackathon.prizePool,
      requiredPrimitive: inferPrimitive(text),
      judgingText: extractSection(text, "How to win", ["Timeline", "Submitting", "Eligibility"]) || mainTrack || hackathon.description,
      rawText: mainTrack || hackathon.description,
      tags: [...hackathon.tags, ...hackathon.chains, "main-track"].slice(0, 16),
      opportunityScore: Math.min(100, hackathon.opportunityScore + 8),
    });
  }

  const bountyMatches = [...text.matchAll(/(?:Best use of|Bounty|Track\s+\d+)[^.]{0,220}/gi)]
    .map((match) => match[0].trim())
    .filter((value) => value.length > 20)
    .slice(0, 6);
  for (const bounty of bountyMatches) {
    tracks.push({
      trackName: bounty.slice(0, 90),
      sponsor: inferSponsor(bounty),
      prize: bounty.match(/\$[\d,]+/)?.[0] ?? null,
      requiredPrimitive: inferPrimitive(bounty),
      judgingText: bounty,
      rawText: bounty,
      tags: [...hackathon.tags, ...hackathon.chains, "sponsor-bounty"].slice(0, 16),
      opportunityScore: Math.min(100, hackathon.opportunityScore + 14),
    });
  }

  if (!tracks.length) {
    tracks.push({
      trackName: hackathon.name,
      sponsor: null,
      prize: hackathon.prizePool,
      requiredPrimitive: inferPrimitive(text),
      judgingText: hackathon.description || "unknown from current sources",
      rawText: text.slice(0, 1_000),
      tags: [...hackathon.tags, ...hackathon.chains].slice(0, 16),
      opportunityScore: hackathon.opportunityScore,
    });
  }
  return tracks;
}

function normalizeExtractedTrack(track: ExtractedTrack, hackathon: HackathonOpportunity): ExtractedTrack {
  return {
    trackName: stringValue(track.trackName, hackathon.name).slice(0, 160),
    sponsor: stringValue(track.sponsor, "") || null,
    prize: stringValue(track.prize, "") || null,
    requiredPrimitive: stringValue(track.requiredPrimitive, "unknown from current sources").slice(0, 260),
    judgingText: stringValue(track.judgingText, hackathon.description || "unknown from current sources").slice(0, 1_000),
    rawText: stringValue(track.rawText, track.judgingText || hackathon.description || "").slice(0, 1_200),
    tags: Array.isArray(track.tags) ? track.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 16) : hackathon.tags,
    opportunityScore: clampScore(Number(track.opportunityScore) || hackathon.opportunityScore),
  };
}

function toBountyTrack(hackathon: HackathonOpportunity, track: ExtractedTrack): BountyTrack {
  const now = new Date().toISOString();
  return {
    id: makeId(`${hackathon.url}:${track.trackName}:${track.sponsor ?? ""}`),
    hackathonName: hackathon.name,
    hackathonUrl: hackathon.url,
    platform: hackathon.platform,
    trackName: track.trackName,
    sponsor: track.sponsor,
    prize: track.prize,
    requiredPrimitive: track.requiredPrimitive,
    judgingText: track.judgingText,
    rawText: track.rawText,
    tags: [...new Set(track.tags)].slice(0, 16),
    opportunityScore: track.opportunityScore,
    discoveredAt: now,
    lastCheckedAt: now,
  };
}

function extractSection(text: string, start: string, ends: string[]): string {
  const startIndex = text.toLowerCase().indexOf(start.toLowerCase());
  if (startIndex === -1) return "";
  const rest = text.slice(startIndex + start.length);
  const endIndexes = ends.map((end) => rest.toLowerCase().indexOf(end.toLowerCase())).filter((index) => index > 0);
  const endIndex = endIndexes.length ? Math.min(...endIndexes) : 900;
  return rest.slice(0, endIndex).trim();
}

function inferPrimitive(text: string): string {
  const lower = text.toLowerCase();
  const primitives = [
    ["pm-AMM", "pm-amm"],
    ["Payment Channels", "payment channel"],
    ["x402", "x402"],
    ["perpetuals", "perpetual"],
    ["prediction markets", "prediction market"],
    ["tokenized RWA", "real-world assets"],
    ["Solana Mobile", "mobile"],
    ["1inch APIs", "1inch"],
    ["EIP-7702", "7702"],
    ["World ID", "world id"],
  ];
  return primitives.find(([, key]) => lower.includes(key))?.[0] ?? "unknown from current sources";
}

function inferSponsor(text: string): string | null {
  const sponsors = ["PREDICT", "OrbitFlare", "Solana Foundation", "World", "Phoenix", "Solflare", "1inch", "Coinbase", "Circle", "Chainlink"];
  const lower = text.toLowerCase();
  return sponsors.find((sponsor) => lower.includes(sponsor.toLowerCase())) ?? null;
}

function stringValue(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function dedupeTracks(tracks: BountyTrack[]): BountyTrack[] {
  const seen = new Set<string>();
  const deduped: BountyTrack[] = [];
  for (const track of tracks) {
    if (seen.has(track.id)) continue;
    seen.add(track.id);
    deduped.push(track);
  }
  return deduped;
}

function makeId(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return url;
  }
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 40;
  return Math.max(0, Math.min(100, Math.round(value)));
}
