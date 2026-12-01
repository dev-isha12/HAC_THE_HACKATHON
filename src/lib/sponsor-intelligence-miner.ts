import { createHash } from "node:crypto";
import { fetchSources } from "./fetch-sources";
import { getOpenAiBaseUrl, getOpenAiModel } from "./openai";
import { getRealEnv } from "./env";
import { listSponsorIntelligence, persistSponsorIntelligence } from "./database";
import type { SourceSeed, SponsorIntelligence, SponsorRefreshResult } from "./types";

type SponsorConfig = {
  sponsor: string;
  ecosystem: SponsorIntelligence["ecosystem"];
  urls: string[];
  knownApis: string[];
  searchQueries: string[];
};

const ETH_SPONSORS: SponsorConfig[] = [
  {
    sponsor: "1inch",
    ecosystem: "Ethereum",
    urls: ["https://1inch.dev/", "https://1inch.com/blog/post/1inch-reveals-hackathon-winners"],
    knownApis: ["Fusion+", "Limit Order Protocol", "Swap API", "Portfolio API", "Token API"],
    searchQueries: ["1inch hackathon winners Fusion+ Limit Order Protocol API bounty"],
  },
  {
    sponsor: "Uniswap",
    ecosystem: "Ethereum",
    urls: ["https://docs.uniswap.org/", "https://uniswap.org/blog"],
    knownApis: ["Uniswap v4 Hooks", "Universal Router", "Permit2", "UniswapX"],
    searchQueries: ["Uniswap hackathon winners v4 hooks bounty ETHGlobal"],
  },
  {
    sponsor: "World",
    ecosystem: "Ethereum",
    urls: ["https://docs.world.org/", "https://world.org/blog"],
    knownApis: ["World ID", "Mini Apps", "Proof of Personhood"],
    searchQueries: ["Worldcoin World ID hackathon winners ETHGlobal bounty"],
  },
  {
    sponsor: "Circle",
    ecosystem: "Multi-chain",
    urls: ["https://developers.circle.com/", "https://www.circle.com/blog"],
    knownApis: ["USDC", "CCTP", "Programmable Wallets", "x402"],
    searchQueries: ["Circle USDC CCTP x402 hackathon winners bounty"],
  },
  {
    sponsor: "Chainlink",
    ecosystem: "Multi-chain",
    urls: ["https://docs.chain.link/", "https://blog.chain.link/"],
    knownApis: ["CCIP", "Data Feeds", "Data Streams", "Automation", "Functions"],
    searchQueries: ["Chainlink hackathon winners CCIP Functions Automation Data Streams"],
  },
  {
    sponsor: "Wormhole",
    ecosystem: "Multi-chain",
    urls: ["https://wormhole.com/docs/", "https://wormhole.com/blog"],
    knownApis: ["Wormhole Messaging", "NTT", "Connect", "Queries"],
    searchQueries: ["Wormhole hackathon winners NTT cross chain bounty"],
  },
  {
    sponsor: "Privy",
    ecosystem: "Ethereum",
    urls: ["https://docs.privy.io/", "https://www.privy.io/blog"],
    knownApis: ["Embedded Wallets", "Auth", "Sessions"],
    searchQueries: ["Privy hackathon winners embedded wallet bounty"],
  },
  {
    sponsor: "Pimlico",
    ecosystem: "Ethereum",
    urls: ["https://docs.pimlico.io/"],
    knownApis: ["ERC-4337", "Paymasters", "Bundlers", "Smart Accounts"],
    searchQueries: ["Pimlico hackathon winners ERC-4337 paymaster bounty"],
  },
  {
    sponsor: "The Graph",
    ecosystem: "Ethereum",
    urls: ["https://thegraph.com/docs/", "https://thegraph.com/blog/"],
    knownApis: ["Subgraphs", "Substreams", "GraphQL Indexing"],
    searchQueries: ["The Graph hackathon winners subgraph bounty ETHGlobal"],
  },
  {
    sponsor: "EAS",
    ecosystem: "Ethereum",
    urls: ["https://docs.attest.org/"],
    knownApis: ["Ethereum Attestation Service", "Schemas", "Attestations"],
    searchQueries: ["Ethereum Attestation Service hackathon winners bounty"],
  },
  {
    sponsor: "Flashbots",
    ecosystem: "Ethereum",
    urls: ["https://docs.flashbots.net/", "https://writings.flashbots.net/"],
    knownApis: ["MEV-Share", "Protect", "SUAVE"],
    searchQueries: ["Flashbots hackathon winners MEV Share SUAVE bounty"],
  },
];

export async function refreshSponsorIntelligence(): Promise<SponsorRefreshResult> {
  const runId = `sponsors-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const warnings: string[] = [];
  const sources = await buildSponsorSources(warnings);
  const fetched = await fetchSources(sources);
  const bySponsor = groupBySponsor(fetched);
  const items = await analyzeSponsors(bySponsor, warnings);
  const stored = await persistSponsorIntelligence(items);
  const top = await listSponsorIntelligence(18);
  return { runId, sponsorsScanned: ETH_SPONSORS.length, stored, top, warnings };
}

async function buildSponsorSources(warnings: string[]): Promise<SourceSeed[]> {
  const sources: SourceSeed[] = [];
  for (const sponsor of ETH_SPONSORS) {
    for (const url of sponsor.urls) {
      sources.push({
        id: makeId(`${sponsor.sponsor}:${url}`),
        title: `${sponsor.sponsor}: ${url}`,
        url,
        kind: "sponsor",
        chains: [sponsor.ecosystem],
        topics: ["sponsor-intelligence", sponsor.sponsor],
        weight: 0.9,
        discovery: "seed",
      });
    }
  }

  const apiKey = getRealEnv("JINA_API_KEY");
  if (!apiKey) return sources;

  for (const sponsor of ETH_SPONSORS) {
    for (const query of sponsor.searchQueries.slice(0, 1)) {
      try {
        const response = await fetch(`https://s.jina.ai/?q=${encodeURIComponent(query)}`, {
          signal: AbortSignal.timeout(12_000),
          headers: { Authorization: `Bearer ${apiKey}`, Accept: "text/plain, text/markdown" },
        });
        if (!response.ok) continue;
        const text = await response.text();
        const urls = [...new Set(text.match(/https?:\/\/[^\s)\]>"']+/g) ?? [])]
          .map((url) => url.replace(/[.,;]+$/, ""))
          .filter((url) => !/\.(png|jpg|jpeg|gif|webp|svg|ico|css|js|woff2?)$/i.test(new URL(url).pathname))
          .slice(0, 3);
        for (const url of urls) {
          sources.push({
            id: makeId(`${sponsor.sponsor}:${url}`),
            title: `${sponsor.sponsor} search: ${url}`,
            url,
            kind: "sponsor",
            chains: [sponsor.ecosystem],
            topics: ["sponsor-intelligence", sponsor.sponsor],
            weight: 0.7,
            discovery: "jina",
          });
        }
      } catch (error) {
        warnings.push(`Sponsor search failed for ${sponsor.sponsor}: ${error instanceof Error ? error.message : "unknown error"}`);
      }
    }
  }
  return sources;
}

function groupBySponsor(sources: Awaited<ReturnType<typeof fetchSources>>): Map<SponsorConfig, typeof sources> {
  const map = new Map<SponsorConfig, typeof sources>();
  for (const sponsor of ETH_SPONSORS) {
    const group = sources.filter((source) => source.topics.includes(sponsor.sponsor) && source.text.length > 500);
    map.set(sponsor, group);
  }
  return map;
}

async function analyzeSponsors(groups: Map<SponsorConfig, Awaited<ReturnType<typeof fetchSources>>>, warnings: string[]): Promise<SponsorIntelligence[]> {
  const apiKey = getRealEnv("AZURE_OPENAI_API_KEY") || getRealEnv("OPENAI_API_KEY");
  const now = new Date().toISOString();
  const items: SponsorIntelligence[] = [];

  for (const [sponsor, sources] of groups.entries()) {
    if (!sources.length) {
      items.push(heuristicSponsor(sponsor, now, []));
      continue;
    }
    if (!apiKey) {
      items.push(heuristicSponsor(sponsor, now, sources.map((source) => source.url)));
      continue;
    }
    const pack = sources
      .slice(0, 5)
      .map((source, index) => [`SOURCE ${index + 1}: ${source.url}`, source.text.slice(0, 2_000)].join("\n"))
      .join("\n\n---\n\n");
    try {
      const response = await fetch(`${getOpenAiBaseUrl()}/chat/completions`, {
        method: "POST",
        signal: AbortSignal.timeout(120_000),
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: getOpenAiModel(),
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "Extract sponsor intelligence for hackathon idea selection. Be literal, source-backed, and skeptical. Return strict JSON.",
            },
            {
              role: "user",
              content: `Sponsor: ${sponsor.sponsor}
Known APIs: ${sponsor.knownApis.join(", ")}
Ecosystem: ${sponsor.ecosystem}

Sources:
${pack}

Return JSON:
{
  "sponsor": "${sponsor.sponsor}",
  "ecosystem": "${sponsor.ecosystem}",
  "apis": ["..."],
  "whatTheyReward": ["specific hackathon-winning behaviors"],
  "pastWinnerExamples": ["..."],
  "docsOrBlogSources": ["source URL"],
  "currentNarratives": ["..."],
  "confidence": "low | medium | high"
}`,
            },
          ],
        }),
      });
      if (!response.ok) {
        warnings.push(`Sponsor analysis failed for ${sponsor.sponsor}: HTTP ${response.status}`);
        items.push(heuristicSponsor(sponsor, now, sources.map((source) => source.url)));
        continue;
      }
      const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = json.choices?.[0]?.message?.content;
      if (!content) {
        items.push(heuristicSponsor(sponsor, now, sources.map((source) => source.url)));
        continue;
      }
      const parsed = JSON.parse(content) as Partial<SponsorIntelligence>;
      items.push(normalizeSponsor(parsed, sponsor, now, sources.map((source) => source.url)));
    } catch (error) {
      warnings.push(`Sponsor analysis failed for ${sponsor.sponsor}: ${error instanceof Error ? error.message : "unknown error"}`);
      items.push(heuristicSponsor(sponsor, now, sources.map((source) => source.url)));
    }
  }
  return items;
}

function normalizeSponsor(parsed: Partial<SponsorIntelligence>, sponsor: SponsorConfig, now: string, urls: string[]): SponsorIntelligence {
  return {
    id: makeId(`${sponsor.ecosystem}:${sponsor.sponsor}`),
    sponsor: sponsor.sponsor,
    ecosystem: sponsor.ecosystem,
    apis: cleanArray(parsed.apis).length ? cleanArray(parsed.apis) : sponsor.knownApis,
    whatTheyReward: cleanArray(parsed.whatTheyReward),
    pastWinnerExamples: cleanArray(parsed.pastWinnerExamples),
    docsOrBlogSources: cleanArray(parsed.docsOrBlogSources).length ? cleanArray(parsed.docsOrBlogSources) : urls,
    currentNarratives: cleanArray(parsed.currentNarratives),
    confidence: parsed.confidence === "high" || parsed.confidence === "medium" || parsed.confidence === "low" ? parsed.confidence : "medium",
    discoveredAt: now,
    lastCheckedAt: now,
  };
}

function heuristicSponsor(sponsor: SponsorConfig, now: string, urls: string[]): SponsorIntelligence {
  return {
    id: makeId(`${sponsor.ecosystem}:${sponsor.sponsor}`),
    sponsor: sponsor.sponsor,
    ecosystem: sponsor.ecosystem,
    apis: sponsor.knownApis,
    whatTheyReward: ["direct use of sponsor APIs/protocols", "clear demo showing sponsor primitive as core workflow"],
    pastWinnerExamples: [],
    docsOrBlogSources: urls,
    currentNarratives: sponsor.knownApis.map((api) => `${api} integrations`),
    confidence: urls.length ? "medium" : "low",
    discoveredAt: now,
    lastCheckedAt: now,
  };
}

function cleanArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim()).slice(0, 16);
}

function makeId(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}
