export type ChainKnowledgeConfig = {
  chain: string;
  reason: string;
  rss: Array<{
    name: string;
    url: string;
    weight: number;
  }>;
  pages: Array<{
    name: string;
    url: string;
    weight: number;
  }>;
  searchQueries: string[];
};

export const CHAIN_KNOWLEDGE_CONFIGS: ChainKnowledgeConfig[] = [
  {
    chain: "Ethereum",
    reason: "Largest smart-contract ecosystem and strongest historical hackathon signal.",
    rss: [
      { name: "Ethereum Foundation Blog", url: "https://blog.ethereum.org/en/feed.xml", weight: 0.98 },
      { name: "Chainlink Blog", url: "https://blog.chain.link/rss/", weight: 0.86 },
      { name: "EigenLayer Blog", url: "https://blog.eigenlayer.xyz/rss/", weight: 0.82 },
    ],
    pages: [
      { name: "Ethereum Magicians", url: "https://ethereum-magicians.org/", weight: 0.78 },
      { name: "ETHGlobal Events", url: "https://ethglobal.com/events", weight: 0.9 },
      { name: "Cryptography Incident Review Group", url: "https://cirg.org", weight: 0.82 },
    ],
    searchQueries: [
      "Ethereum developer pain points account abstraction wallets 2026",
      "Ethereum hackathon winners sponsor bounties 2026",
      "Ethereum protocol roadmap app layer problems builders",
      "Ethereum restaking AVS developer problems EigenLayer",
    ],
  },
  {
    chain: "Solana",
    reason: "High hackathon velocity, strong consumer/devtool opportunities, and Colosseum/Superteam ecosystem.",
    rss: [],
    pages: [
      { name: "Solana News", url: "https://solana.com/news", weight: 0.92 },
      { name: "Superteam Earn", url: "https://earn.superteam.fun/", weight: 0.9 },
      { name: "Solana Stack Exchange", url: "https://solana.stackexchange.com/", weight: 0.76 },
    ],
    searchQueries: [
      "Solana developer pain points Anchor transaction debugging 2026",
      "Solana hackathon winners Colosseum projects patterns 2026",
      "Solana consumer crypto wallet onboarding problems builders",
      "Solana StackExchange common errors Anchor program 2026",
    ],
  },
  {
    chain: "Base",
    reason: "Rising consumer-chain distribution with strong online hackathon and sponsor fit.",
    rss: [],
    pages: [
      { name: "Base Blog", url: "https://www.base.org/blog", weight: 0.88 },
      { name: "Coinbase Developer Platform Blog", url: "https://www.coinbase.com/developer-platform/discover/blog", weight: 0.82 },
      { name: "Privy Blog", url: "https://www.privy.io/blog", weight: 0.78 },
      { name: "Farcaster Blog", url: "https://www.farcaster.xyz/blog", weight: 0.74 },
    ],
    searchQueries: [
      "Base builders pain points consumer crypto onboarding 2026",
      "Base hackathon winners onchain summer mini apps 2026",
      "Base Coinbase developer platform wallet problems builders",
      "Farcaster Base mini apps developer opportunities 2026",
    ],
  },
  {
    chain: "Monad",
    reason: "Rising EVM ecosystem with performance narrative and likely online builder/hackathon momentum.",
    rss: [],
    pages: [
      { name: "Monad Blog", url: "https://www.monad.xyz/blog", weight: 0.84 },
      { name: "Monad Developer Docs", url: "https://docs.monad.xyz/", weight: 0.78 },
      { name: "ETHGlobal Events", url: "https://ethglobal.com/events", weight: 0.7 },
    ],
    searchQueries: [
      "Monad blockchain developer ecosystem hackathon 2026",
      "Monad EVM performance apps developer problems builders",
      "Monad hackathon bounties sponsor project ideas",
      "Monad DeFi developer tooling pain points",
    ],
  },
];

export function getConfiguredChains(requestedChains?: string[]): ChainKnowledgeConfig[] {
  if (!requestedChains?.length) return CHAIN_KNOWLEDGE_CONFIGS;
  const wanted = new Set(requestedChains.map((chain) => chain.toLowerCase()));
  const matches = CHAIN_KNOWLEDGE_CONFIGS.filter((config) => wanted.has(config.chain.toLowerCase()));
  return matches.length ? matches : CHAIN_KNOWLEDGE_CONFIGS;
}
