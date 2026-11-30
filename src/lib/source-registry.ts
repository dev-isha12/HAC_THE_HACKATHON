import type { SourceSeed } from "./types";

export const DEFAULT_SOURCES: SourceSeed[] = [
  {
    id: "ethglobal-events",
    title: "ETHGlobal events and past hackathons",
    url: "https://ethglobal.com/events",
    kind: "hackathon",
    chains: ["ethereum", "base", "evm"],
    topics: ["hackathons", "winners", "sponsors"],
    weight: 0.95,
  },
  {
    id: "devpost-hackathons",
    title: "Devpost open hackathons",
    url: "https://devpost.com/hackathons",
    kind: "hackathon",
    chains: ["multi-chain", "web3"],
    topics: ["hackathons", "prizes", "deadlines"],
    weight: 0.82,
  },
  {
    id: "dorahacks-hackathons",
    title: "DoraHacks hackathons",
    url: "https://dorahacks.io/hackathon",
    kind: "hackathon",
    chains: ["multi-chain", "web3"],
    topics: ["hackathons", "ecosystem"],
    weight: 0.8,
  },
  {
    id: "ethereum-blog",
    title: "Ethereum Foundation blog",
    url: "https://blog.ethereum.org/en/",
    kind: "protocol_blog",
    chains: ["ethereum"],
    topics: ["protocol", "research", "roadmap"],
    weight: 0.96,
  },
  {
    id: "solana-news",
    title: "Solana news",
    url: "https://solana.com/news",
    kind: "protocol_blog",
    chains: ["solana"],
    topics: ["ecosystem", "consumer", "developers"],
    weight: 0.95,
  },
  {
    id: "base-blog",
    title: "Base blog",
    url: "https://www.base.org/blog",
    kind: "protocol_blog",
    chains: ["base", "ethereum"],
    topics: ["consumer", "builders", "onchain apps"],
    weight: 0.9,
  },
  {
    id: "monad-blog",
    title: "Monad blog",
    url: "https://www.monad.xyz/blog",
    kind: "protocol_blog",
    chains: ["monad", "evm"],
    topics: ["new chain", "performance", "developers"],
    weight: 0.83,
  },
  {
    id: "chainlink-blog",
    title: "Chainlink blog",
    url: "https://blog.chain.link/",
    kind: "sponsor",
    chains: ["chainlink", "multi-chain"],
    topics: ["oracles", "ccip", "automation", "data"],
    weight: 0.9,
  },
  {
    id: "circle-blog",
    title: "Circle blog",
    url: "https://www.circle.com/blog",
    kind: "sponsor",
    chains: ["stablecoins", "multi-chain"],
    topics: ["usdc", "payments", "stablecoins"],
    weight: 0.9,
  },
  {
    id: "wormhole-blog",
    title: "Wormhole blog",
    url: "https://wormhole.com/blog",
    kind: "sponsor",
    chains: ["wormhole", "multi-chain"],
    topics: ["interoperability", "cross-chain", "messaging"],
    weight: 0.86,
  },
  {
    id: "github-trending-typescript",
    title: "GitHub trending TypeScript",
    url: "https://github.com/trending/typescript?since=weekly",
    kind: "github",
    chains: ["developer-tools"],
    topics: ["open-source", "developer tooling", "agent tools"],
    weight: 0.7,
  },
  {
    id: "ethereum-magicians",
    title: "Ethereum Magicians forum",
    url: "https://ethereum-magicians.org/",
    kind: "forum",
    chains: ["ethereum"],
    topics: ["standards", "account abstraction", "protocol debate"],
    weight: 0.78,
  },
];

export function selectSources(focusChains: string[], customSources: string[], maxSources: number): SourceSeed[] {
  const normalizedFocus = focusChains.map((chain) => chain.toLowerCase().trim()).filter(Boolean);
  const ranked = [...DEFAULT_SOURCES].sort((a, b) => {
    const aMatches = normalizedFocus.some((chain) => a.chains.join(" ").toLowerCase().includes(chain));
    const bMatches = normalizedFocus.some((chain) => b.chains.join(" ").toLowerCase().includes(chain));
    return Number(bMatches) - Number(aMatches) || b.weight - a.weight;
  });

  const custom = customSources
    .map((url, index): SourceSeed | null => {
      const trimmed = url.trim();
      if (!trimmed) return null;
      return {
        id: `custom-${index + 1}`,
        title: `Custom source ${index + 1}`,
        url: trimmed,
        kind: "custom",
        chains: normalizedFocus.length ? normalizedFocus : ["web3"],
        topics: ["user-supplied"],
        weight: 1,
      };
    })
    .filter((source): source is SourceSeed => Boolean(source));

  return [...custom, ...ranked].slice(0, Math.max(3, Math.min(maxSources, 16)));
}
