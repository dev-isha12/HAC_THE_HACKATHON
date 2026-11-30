export type ProblemSourceConfig = {
  chain: string;
  githubRepos: string[];
  githubQueries: string[];
  stackExchange?: {
    site: string;
    tags: string[];
    queries: string[];
  };
  forumUrls: string[];
};

export const PROBLEM_SOURCE_CONFIGS: ProblemSourceConfig[] = [
  {
    chain: "Ethereum",
    githubRepos: [
      "ethereum/solidity",
      "ethereum/go-ethereum",
      "foundry-rs/foundry",
      "wevm/viem",
      "wevm/wagmi",
      "OpenZeppelin/openzeppelin-contracts",
    ],
    githubQueries: [
      "account abstraction",
      "gas estimation",
      "wallet error",
      "deployment failed",
      "transaction reverted",
      "rpc error",
    ],
    stackExchange: {
      site: "ethereum",
      tags: ["solidity", "web3js", "ethers.js", "go-ethereum", "foundry"],
      queries: ["transaction reverted", "gas estimation", "wallet", "deployment error", "contract verification"],
    },
    forumUrls: ["https://ethereum-magicians.org/", "https://ethresear.ch/"],
  },
  {
    chain: "Solana",
    githubRepos: [
      "coral-xyz/anchor",
      "solana-labs/wallet-adapter",
      "solana-labs/solana-web3.js",
      "solana-program/token-2022",
    ],
    githubQueries: ["anchor error", "transaction simulation", "wallet adapter", "program deploy", "rpc", "token account"],
    stackExchange: {
      site: "solana",
      tags: ["anchor", "transactions", "wallet", "token", "solana-web3js"],
      queries: ["anchor error", "transaction failed", "wallet adapter", "program deploy", "token account"],
    },
    forumUrls: ["https://solana.stackexchange.com/"],
  },
  {
    chain: "Base",
    githubRepos: ["coinbase/onchainkit", "wevm/wagmi", "wevm/viem"],
    githubQueries: ["onchainkit error", "wallet connect", "base transaction", "paymaster", "smart wallet"],
    stackExchange: {
      site: "ethereum",
      tags: ["base", "wagmi", "viem", "walletconnect"],
      queries: ["Base wallet", "Base transaction", "OnchainKit", "smart wallet"],
    },
    forumUrls: ["https://base.org/blog", "https://www.coinbase.com/developer-platform/discover/blog"],
  },
  {
    chain: "Monad",
    githubRepos: ["wevm/viem", "foundry-rs/foundry"],
    githubQueries: ["monad evm", "parallel evm", "evm performance", "rpc error"],
    stackExchange: {
      site: "ethereum",
      tags: ["evm", "foundry", "viem"],
      queries: ["parallel evm", "evm performance", "rpc error"],
    },
    forumUrls: ["https://docs.monad.xyz/", "https://www.monad.xyz/blog"],
  },
];

export function getProblemSourceConfigs(requestedChains?: string[]): ProblemSourceConfig[] {
  if (!requestedChains?.length) return PROBLEM_SOURCE_CONFIGS;
  const wanted = new Set(requestedChains.map((chain) => chain.toLowerCase()));
  const matches = PROBLEM_SOURCE_CONFIGS.filter((config) => wanted.has(config.chain.toLowerCase()));
  return matches.length ? matches : PROBLEM_SOURCE_CONFIGS;
}
