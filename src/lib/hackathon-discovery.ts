import { createHash } from "node:crypto";
import { getRealEnv } from "./env";
import { replaceHackathonOpportunities, listTopHackathons } from "./database";
import type { HackathonOpportunity, HackathonRefreshResult } from "./types";

type RawHackathon = {
  name: string;
  url: string;
  platform: HackathonOpportunity["platform"];
  source: string;
  description: string;
  startsAt: string | null;
  endsAt: string | null;
  mode: HackathonOpportunity["mode"];
  eventType?: HackathonOpportunity["eventType"];
  location: string | null;
  prizePool: string | null;
  tags: string[];
};

const WEB3_KEYWORDS = [
  "web3",
  "crypto",
  "blockchain",
  "ethereum",
  "solana",
  "base",
  "monad",
  "defi",
  "wallet",
  "stablecoin",
  "onchain",
  "zero knowledge",
  "zk",
  "dao",
  "nft",
  "token",
  "chainlink",
  "circle",
  "wormhole",
];

const CHAIN_KEYWORDS: Record<string, string[]> = {
  Ethereum: ["ethereum", "ethglobal", "evm", "zk", "account abstraction", "defi"],
  Solana: ["solana", "anchor", "superteam", "colosseum"],
  Base: ["base", "coinbase", "farcaster", "onchain summer"],
  Monad: ["monad"],
};

export async function refreshHackathons(): Promise<HackathonRefreshResult> {
  const runId = `hackathons-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const warnings: string[] = [];

  const raw = [
    ...(await discoverSolanaHackathons(warnings)),
    ...(await discoverSuperteam(warnings)),
    ...discoverKnownEthOnline(),
    ...(await discoverDevpost(warnings)),
    ...(await discoverEthGlobal(warnings)),
    ...(await discoverDoraHacks(warnings)),
    ...(await discoverWithJina(warnings)),
  ];

  const opportunities = dedupeRawHackathons(raw)
    .map(toOpportunity)
    .filter((item) => item.opportunityScore >= 35)
    .sort((a, b) => b.opportunityScore - a.opportunityScore)
    .slice(0, 40);

  const stored = await replaceHackathonOpportunities(opportunities);
  const top = await listTopHackathons(8);

  return {
    runId,
    discovered: raw.length,
    stored,
    top,
    warnings,
  };
}

async function discoverSolanaHackathons(warnings: string[]): Promise<RawHackathon[]> {
  try {
    const index = await fetchReadableText("https://hackathons.solana.com/");
    const links = [...new Set(index.match(/\/hackathons\/[a-z0-9-]+/gi) ?? [])]
      .filter((link) => !["/hackathons/perps-and-prediction-markets/submit"].includes(link))
      .slice(0, 8);
    const items: RawHackathon[] = [];

    for (const link of links) {
      const url = `https://hackathons.solana.com${link}`;
      const detail = await fetchReadableText(url);
      const name = extractHeading(detail) || titleFromUrl(url);
      const prizePool = matchAfterLabel(detail, "Prize pool") || matchMoney(detail);
      const submissionsClose = extractDateLike(detail, "Submissions close");
      const schedule = matchAfterLabel(detail, "Schedule");
      const description = extractDescription(detail, name);
      const partnerLines = extractSectionLines(detail, "Partners").slice(0, 5);
      const whatToBuild = extractSectionLines(detail, "What to build").slice(0, 8);
      const judging = extractSectionLines(detail, "Judging").slice(0, 4);
      const mode: HackathonOpportunity["mode"] = /submit project|submissions close|once funded|register/i.test(detail) ? "online" : "unknown";
      const eventType: HackathonOpportunity["eventType"] = /once funded|seeking sponsors/i.test(detail) ? "bounty" : "online";
      items.push({
        name,
        url,
        platform: "Other",
        source: "solana-hackathons",
        description: [description, whatToBuild.join(" "), judging.join(" "), partnerLines.join(" ")].filter(Boolean).join("\n").slice(0, 1_500),
        startsAt: null,
        endsAt: submissionsClose,
        mode,
        eventType,
        location: null,
        prizePool,
        tags: [
          "solana",
          "remote",
          "online",
          eventType,
          ...name.toLowerCase().split(/\s+/).filter((word) => word.length > 3),
          ...partnerLines.join(" ").toLowerCase().split(/\s+/).filter((word) => word.length > 4).slice(0, 6),
        ],
      });
      if (schedule && !items[items.length - 1].description.includes(schedule)) {
        items[items.length - 1].description += `\nSchedule: ${schedule}`;
      }
    }

    return items;
  } catch (error) {
    warnings.push(`Solana hackathons discovery failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return [];
  }
}

async function discoverSuperteam(warnings: string[]): Promise<RawHackathon[]> {
  const url = "https://earn.superteam.fun/hackathon/crypto-worlds-fair";
  try {
    const text = await fetchReadableText(url);
    return [
      {
        name: "Superteam Earn — Crypto World's Fair Sidetracks",
        url,
        platform: "Other",
        source: "superteam-earn",
        description:
          extractDescription(text, "Crypto World's Fair") ||
          "Submit to sidetracks of the latest Solana Global Hackathon. Superteam Earn hosts Solana bounties, grants, projects, and hackathon side tracks.",
        startsAt: null,
        endsAt: null,
        mode: "online",
        eventType: "bounty",
        location: null,
        prizePool: matchAfterLabel(text, "Total Prizes") || null,
        tags: ["solana", "superteam", "colosseum", "crypto world's fair", "sidetracks", "remote", "bounty"],
      },
    ];
  } catch (error) {
    warnings.push(`Superteam discovery failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return [];
  }
}

function discoverKnownEthOnline(): RawHackathon[] {
  return [
    {
      name: "ETHGlobal Agentic Markets",
      url: "https://ethglobal.com/events/agenticmarkets",
      platform: "ETHGlobal",
      source: "known-ethglobal-online",
      description: "Async ETHGlobal hackathon focused on agentic markets. Direct page may be bot-protected, so treat as known online target and verify with secondary sources.",
      startsAt: null,
      endsAt: null,
      mode: "online",
      eventType: "async",
      location: null,
      prizePool: null,
      tags: ["ethereum", "ethglobal", "async", "online", "agents", "markets"],
    },
    {
      name: "ETHOnline",
      url: "https://ethglobal.com/events/ethonline2026",
      platform: "ETHGlobal",
      source: "known-ethglobal-online",
      description: "ETHGlobal's online/async flagship hackathon. Use as trend/target when active; verify date and tracks from secondary sources if ETHGlobal page is protected.",
      startsAt: null,
      endsAt: null,
      mode: "online",
      eventType: "async",
      location: null,
      prizePool: null,
      tags: ["ethereum", "ethglobal", "ethonline", "async", "online"],
    },
    {
      name: "ETHGlobal Open Agents",
      url: "https://ethglobal.com/events/openagents",
      platform: "ETHGlobal",
      source: "known-ethglobal-online",
      description: "ETHGlobal online/async agent hackathon signal. Use for AI x crypto winner-pattern context and verify activity from secondary sources.",
      startsAt: null,
      endsAt: null,
      mode: "online",
      eventType: "async",
      location: null,
      prizePool: null,
      tags: ["ethereum", "ethglobal", "open agents", "ai", "async", "online"],
    },
  ];
}

async function discoverDevpost(warnings: string[]): Promise<RawHackathon[]> {
  try {
    const response = await fetch("https://devpost.com/hackathons", {
      signal: AbortSignal.timeout(15_000),
      headers: {
        Accept: "text/html,application/xhtml+xml,text/plain",
        "User-Agent": "JudgeSwarmRadar/0.4 (+hackathon discovery)",
      },
    });
    if (!response.ok) {
      warnings.push(`Devpost discovery failed with HTTP ${response.status}`);
      return [];
    }
    const html = await response.text();
    const json = extractJsonLd(html);
    const elements = json?.itemListElement;
    if (!Array.isArray(elements)) return [];

    return elements
      .map((entry: unknown): RawHackathon | null => {
        const item = typeof entry === "object" && entry !== null ? (entry as { item?: Record<string, unknown> }).item : undefined;
        if (!item) return null;
        const url = stringValue(item.url) || stringValue(item["@id"]).replace(/#event$/, "");
        if (!url) return null;
        const keywords = Array.isArray(item.keywords) ? item.keywords.filter((tag): tag is string => typeof tag === "string") : [];
        const location = parseLocation(item.location);
        const additional = Array.isArray(item.additionalProperty) ? item.additionalProperty : [];
        const prize = parsePrize(additional);
        return {
          name: stringValue(item.name) || "Untitled Devpost hackathon",
          url,
          platform: "Devpost",
          source: "devpost-json-ld",
          description: stringValue(item.description),
          startsAt: safeIso(stringValue(item.startDate)),
          endsAt: safeIso(stringValue(item.endDate)),
          mode: stringValue(item.eventAttendanceMode).toLowerCase().includes("online") ? "online" : "offline",
          location,
          prizePool: prize,
          tags: keywords,
        };
      })
      .filter((item): item is RawHackathon => Boolean(item));
  } catch (error) {
    warnings.push(`Devpost discovery failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return [];
  }
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(18_000),
    headers: {
      Accept: "text/html,text/markdown,text/plain",
      "User-Agent": "JudgeSwarmRadar/0.5 (+remote hackathon discovery)",
    },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  const raw = await response.text();
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchReadableText(url: string): Promise<string> {
  const direct = await fetchText(url).catch(() => "");
  if (direct.length > 1_200 && /hackathon|submissions|bounties|prize|judging/i.test(direct)) return direct;
  const reader = await fetchText(`https://r.jina.ai/${url}`).catch(() => "");
  return reader.length > direct.length ? reader : direct;
}

function extractHeading(text: string): string {
  return text.match(/#\s+([^\n]+)/)?.[1]?.trim() || text.match(/\b(LIVE|SEEKING SPONSORS)[^#]*#\s*([A-Z][^#]+)/)?.[2]?.trim() || "";
}

function matchAfterLabel(text: string, label: string): string | null {
  const pattern = new RegExp(`${escapeRegExp(label)}\\s*:?\\s*([^\\n]{1,120})`, "i");
  return text.match(pattern)?.[1]?.trim() ?? null;
}

function matchMoney(text: string): string | null {
  return text.match(/\$[\d,]+(?:\s*(?:main track|prizes|goal|bounties))?/i)?.[0] ?? null;
}

function extractDateLike(text: string, label: string): string | null {
  const section = matchAfterLabel(text, label);
  if (!section) return null;
  const parsed = Date.parse(section.replace(/in \d+ days?/i, ""));
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

function extractDescription(text: string, name: string): string {
  const index = text.toLowerCase().indexOf(name.toLowerCase());
  if (index === -1) return "";
  return text.slice(index + name.length, index + name.length + 900).trim();
}

function extractSectionLines(text: string, sectionName: string): string[] {
  const index = text.toLowerCase().indexOf(sectionName.toLowerCase());
  if (index === -1) return [];
  const slice = text.slice(index + sectionName.length, index + sectionName.length + 1_500);
  return slice
    .split(/(?:\s-\s|\. |\n)/)
    .map((line) => line.trim())
    .filter((line) => line.length > 20)
    .slice(0, 10);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function discoverEthGlobal(warnings: string[]): Promise<RawHackathon[]> {
  try {
    const response = await fetch("https://r.jina.ai/https://ethglobal.com/events", {
      signal: AbortSignal.timeout(18_000),
      headers: { Accept: "text/markdown" },
    });
    if (!response.ok) return [];
    const text = await response.text();
    return extractNamedEvents(text, "ETHGlobal", "https://ethglobal.com/events").map((event) => ({
      ...event,
      platform: "ETHGlobal" as const,
      source: "ethglobal-events",
      tags: [...event.tags, "ethereum", "hackathon"],
    }));
  } catch (error) {
    warnings.push(`ETHGlobal discovery failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return [];
  }
}

async function discoverDoraHacks(warnings: string[]): Promise<RawHackathon[]> {
  try {
    const response = await fetch("https://r.jina.ai/https://dorahacks.io/hackathon", {
      signal: AbortSignal.timeout(18_000),
      headers: { Accept: "text/markdown" },
    });
    if (!response.ok) return [];
    const text = await response.text();
    return extractNamedEvents(text, "DoraHacks", "https://dorahacks.io/hackathon").map((event) => ({
      ...event,
      platform: "DoraHacks" as const,
      source: "dorahacks-hackathon",
      tags: [...event.tags, "hackathon"],
    }));
  } catch (error) {
    warnings.push(`DoraHacks discovery failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return [];
  }
}

async function discoverWithJina(warnings: string[]): Promise<RawHackathon[]> {
  const apiKey = getRealEnv("JINA_API_KEY");
  if (!apiKey) return [];

  const queries = [
    "online web3 hackathon crypto blockchain prizes 2026",
    "Solana online hackathon bounty 2026",
    "Base blockchain online hackathon builders 2026",
    "Monad hackathon bounty builders 2026",
  ];
  const found: RawHackathon[] = [];

  for (const query of queries) {
    try {
      const response = await fetch(`https://s.jina.ai/?q=${encodeURIComponent(query)}`, {
        signal: AbortSignal.timeout(12_000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: "text/plain, text/markdown",
        },
      });
      if (!response.ok) continue;
      const text = await response.text();
      const urls = [...new Set(text.match(/https?:\/\/[^\s)\]>"']+/g) ?? [])]
        .map((url) => url.replace(/[.,;]+$/, ""))
        .filter(isLikelyHackathonUrl)
        .slice(0, 6);
      for (const url of urls) {
        const title = titleFromUrl(url);
        found.push({
          name: title,
          url,
          platform: "Jina",
          source: `jina:${query}`,
          description: title,
          startsAt: null,
          endsAt: null,
          mode: /online|virtual|async/i.test(url) ? "online" : "unknown",
          eventType: /bounty|earn/i.test(url) ? "bounty" : /online|virtual|async/i.test(url) ? "online" : "unknown",
          location: null,
          prizePool: null,
          tags: title.toLowerCase().split(/\s+/).filter((word) => word.length > 3).slice(0, 8),
        });
      }
    } catch (error) {
      warnings.push(`Jina hackathon search failed for "${query}": ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  return found;
}

function toOpportunity(raw: RawHackathon): HackathonOpportunity {
  const now = new Date().toISOString();
  const name = normalizeHackathonName(raw.name, raw.url, raw.platform);
  const text = `${name} ${raw.description} ${raw.tags.join(" ")} ${raw.url}`.toLowerCase();
  const eventType = raw.eventType ?? inferEventType(text, raw.mode);
  const onlineEligible = isOnlineEligible(eventType, raw.mode, text, raw.platform);
  const strategicUse: HackathonOpportunity["strategicUse"] = onlineEligible ? "target" : "trend";
  const web3Matches = WEB3_KEYWORDS.filter((keyword) => text.includes(keyword));
  const chains = Object.entries(CHAIN_KEYWORDS)
    .filter(([, keywords]) => keywords.some((keyword) => text.includes(keyword)))
    .map(([chain]) => chain);
  const onlineBonus = onlineEligible ? 26 : eventType === "conference" || eventType === "irl" ? -28 : 0;
  const web3Bonus = Math.min(32, web3Matches.length * 7);
  const chainBonus = Math.min(20, chains.length * 8);
  const prizeBonus = raw.prizePool ? 12 : 0;
  const deadlineBonus = scoreDeadline(raw.endsAt);
  const platformBonus = raw.platform === "ETHGlobal" ? 12 : raw.platform === "Devpost" ? 8 : raw.platform === "DoraHacks" ? 8 : 4;
  const score = clampScore(20 + onlineBonus + web3Bonus + chainBonus + prizeBonus + deadlineBonus + platformBonus);

  const reasonParts = [
    onlineEligible ? `${eventType} eligible` : `${eventType} trend-only`,
    web3Matches.length ? `${web3Matches.slice(0, 4).join(", ")} signal` : "weak web3 signal",
    chains.length ? `${chains.join("/")} fit` : "chain fit unclear",
    raw.prizePool ? `prize: ${raw.prizePool}` : "prize unknown",
  ];

  return {
    id: makeId(raw.url),
    name,
    url: raw.url,
    platform: raw.platform,
    source: raw.source,
    description: raw.description.slice(0, 1_000),
    startsAt: raw.startsAt,
    endsAt: raw.endsAt,
    mode: raw.mode,
    eventType,
    onlineEligible,
    strategicUse,
    location: raw.location,
    prizePool: raw.prizePool,
    chains: chains.length ? chains : inferChainsFromTags(raw.tags),
    tags: [...new Set([...raw.tags, ...web3Matches])].slice(0, 16),
    opportunityScore: score,
    reason: reasonParts.join("; "),
    discoveredAt: now,
    lastCheckedAt: now,
  };
}

function extractJsonLd(html: string): Record<string, unknown> | null {
  const scripts = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const script of scripts) {
    try {
      const parsed = JSON.parse(script[1]);
      if (parsed?.["@type"] === "ItemList") return parsed;
    } catch {
      // try next
    }
  }
  return null;
}

function extractNamedEvents(text: string, platform: "ETHGlobal" | "DoraHacks", baseUrl: string): RawHackathon[] {
  const lines = text.split(/\r?\n/);
  const events: RawHackathon[] = [];
  for (const line of lines) {
    const heading = line.match(/^#{2,4}\s+(.+)/)?.[1]?.trim();
    if (!heading) continue;
    if (isGenericHeading(heading)) continue;
    if (!/hack|agent|defi|online|global|solana|ethereum|base|monad|web3|crypto/i.test(heading)) continue;
    events.push({
      name: heading,
      url: baseUrl,
      platform,
      source: platform,
      description: heading,
      startsAt: null,
      endsAt: null,
      mode: /online|async|virtual/i.test(heading) ? "online" : "unknown",
      location: null,
      prizePool: null,
      tags: heading.toLowerCase().split(/\s+/).filter((word) => word.length > 3).slice(0, 8),
    });
  }
  return events.slice(0, 20);
}

function normalizeHackathonName(name: string, url: string, platform: HackathonOpportunity["platform"]): string {
  const trimmed = name.trim();
  if (!trimmed || isGenericHeading(trimmed)) {
    const fromUrl = titleFromUrl(url);
    return fromUrl === "Hackathons" ? `${platform} Hackathons` : fromUrl;
  }
  if (trimmed.toLowerCase() === "hackathons") return `${platform} Hackathons`;
  return trimmed;
}

function isGenericHeading(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    normalized === "events" ||
    normalized === "hackathons" ||
    normalized === "upcoming" ||
    normalized === "past" ||
    normalized.includes(".com") ||
    normalized.includes("sign in") ||
    normalized.includes("login")
  );
}

function scoreDeadline(endsAt: string | null): number {
  if (!endsAt) return 5;
  const end = Date.parse(endsAt);
  if (!Number.isFinite(end)) return 5;
  const days = (end - Date.now()) / 86_400_000;
  if (days < 0) return -40;
  if (days <= 3) return 4;
  if (days <= 45) return 18;
  if (days <= 120) return 12;
  return 4;
}

function inferEventType(
  text: string,
  mode: HackathonOpportunity["mode"],
): HackathonOpportunity["eventType"] {
  if (/async hackathon|async|online hackathon|virtual|remote/.test(text)) return "async";
  if (/bounty|bounties|earn|quest|challenge/.test(text)) return "bounty";
  if (/grant|grants/.test(text)) return "grant";
  if (/conference|summit|pragma|breakpoint/.test(text)) return "conference";
  if (/irl|in person|in-person|city|venue|cannes|taipei|nyc|new york|lisbon|tokyo|mumbai|buenos aires/.test(text)) return "irl";
  if (mode === "online") return "online";
  if (mode === "hybrid") return "online";
  return "unknown";
}

function isOnlineEligible(
  eventType: HackathonOpportunity["eventType"],
  mode: HackathonOpportunity["mode"],
  text: string,
  platform: HackathonOpportunity["platform"],
): boolean {
  if (eventType === "async" || eventType === "online" || eventType === "bounty" || eventType === "grant") return true;
  if (mode === "online" || mode === "hybrid") return true;
  if (/superteam|earn|bounty|quest|online|async|virtual|remote|hackathons\.solana/.test(text)) return true;
  if (platform === "DoraHacks" && !/irl|in-person|conference/.test(text)) return true;
  return false;
}

function parseLocation(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const address = record.address;
  if (typeof address === "object" && address !== null) {
    const addressRecord = address as Record<string, unknown>;
    return [addressRecord.name, addressRecord.addressLocality, addressRecord.addressRegion].filter(Boolean).join(", ") || null;
  }
  return stringValue(record.name) || null;
}

function parsePrize(properties: unknown[]): string | null {
  for (const property of properties) {
    if (!property || typeof property !== "object") continue;
    const record = property as Record<string, unknown>;
    if (String(record.name ?? "").toLowerCase().includes("prize")) {
      const value = stringValue(record.value);
      const unit = stringValue(record.unitText);
      return [value, unit].filter(Boolean).join(" ") || null;
    }
  }
  return null;
}

function inferChainsFromTags(tags: string[]): string[] {
  const text = tags.join(" ").toLowerCase();
  return Object.entries(CHAIN_KEYWORDS)
    .filter(([, keywords]) => keywords.some((keyword) => text.includes(keyword)))
    .map(([chain]) => chain);
}

function dedupeRawHackathons(items: RawHackathon[]): RawHackathon[] {
  const seen = new Set<string>();
  const deduped: RawHackathon[] = [];
  for (const item of items) {
    const key = normalizeUrl(item.url) || item.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }
  return deduped;
}

function isLikelyHackathonUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const full = `${host} ${parsed.pathname}`.toLowerCase();
    if (/\.(png|jpg|jpeg|gif|webp|svg|ico|css|js|woff|woff2)$/i.test(parsed.pathname)) return false;
    if (host.includes("youtube") || host.includes("google") || host.includes("x.com")) return false;
    if (host === "hackathons.solana.com" && !/^\/hackathons\/[a-z0-9-]+\/?$/i.test(parsed.pathname)) return false;
    if (/superteam\.fun/.test(host) && /\/earn\/(all|grants|feed)/.test(parsed.pathname)) return false;
    return /hackathon|\/hack|devpost|ethglobal|dorahacks|colosseum|encode|superteam|bounty|\/earn|event/i.test(full);
  } catch {
    return false;
  }
}

function titleFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const slug = parsed.pathname.split("/").filter(Boolean).pop() || parsed.hostname;
    const title = slug
      .replace(/[-_]/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase())
      .slice(0, 80);
    return title === "Hackathons" ? `${parsed.hostname.replace(/^www\./, "")} Hackathons` : title;
  } catch {
    return "Discovered hackathon";
  }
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

function safeIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function makeId(value: string): string {
  return createHash("sha256").update(normalizeUrl(value)).digest("hex").slice(0, 32);
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}
