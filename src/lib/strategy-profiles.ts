import type { RadarRequest } from "./types";

export type StrategyProfile = RadarRequest["strategyProfile"];

export const STRATEGY_PROFILE_COPY: Record<StrategyProfile, string> = {
  ethereum: [
    "Ethereum / ETHGlobal strategy:",
    "- Primary signal: exact sponsor/bounty/track wording.",
    "- Prioritize direct sponsor API/protocol integrations, composability, account abstraction/wallet UX, privacy/ZK/security, DeFi primitives, and cross-chain interoperability.",
    "- Winning ideas should feel like they were built for a specific track or sponsor stack, not a generic startup pitch.",
    "- Demo clarity matters: a judge should understand the sponsor integration in under 30 seconds.",
    "- Downweight Solana-style product/startup logic unless the selected hackathon is explicitly EVM/consumer/product-focused.",
  ].join("\n"),
  solana: [
    "Solana / Colosseum / Superteam strategy:",
    "- Primary signal: Solana-native product wedge and ecosystem narrative.",
    "- Prioritize consumer apps, payments, mobile, trading/perps/prediction markets, DePIN, infra/devtools, and startup potential.",
    "- Sponsor/bounty fit matters, but real Solana product potential matters more than generic sponsor name-dropping.",
    "- Ideas should exploit Solana-specific properties: speed, cheap transactions, mobile distribution, wallets, payments, onchain markets.",
    "- Downweight ETHGlobal-style composability unless there is an explicit sponsor bounty.",
  ].join("\n"),
  base: [
    "Base / Coinbase ecosystem strategy:",
    "- Primary signal: consumer distribution, wallet/onboarding UX, Mini Apps/Farcaster, OnchainKit, stablecoin/payments, and Coinbase Developer Platform fit.",
    "- Ideas should feel like usable consumer or merchant products, not only infrastructure.",
    "- Strong fit for embedded wallet flows, social apps, agent payments, stablecoin checkout, and onchain commerce.",
  ].join("\n"),
  monad: [
    "Monad strategy:",
    "- Primary signal: rising EVM ecosystem with performance/devtool/trading/product wedge.",
    "- Prioritize fast EVM-native apps, trading/perps, consumer products, RPC/performance tooling, and developer onboarding.",
    "- Ideas should show why parallel/performance-oriented EVM matters, not merely deploy a generic Solidity app.",
  ].join("\n"),
  mixed: [
    "Mixed-chain strategy:",
    "- Use chain-specific strategy only where the selected hackathon or bounty makes the target ecosystem explicit.",
    "- Do not blend incompatible patterns. ETHGlobal sponsor-track logic, Solana product-wedge logic, Base consumer logic, and Monad performance logic should remain distinct.",
  ].join("\n"),
};

export const STRATEGY_PROFILES = Object.keys(STRATEGY_PROFILE_COPY) as StrategyProfile[];

export function isStrategyProfile(value: unknown): value is StrategyProfile {
  return typeof value === "string" && (STRATEGY_PROFILES as string[]).includes(value);
}

/** One recognised chain family -> its profile; several different families (or none) -> "mixed". */
export function inferStrategyProfile(focusChains: string[]): StrategyProfile {
  const profiles = new Set<StrategyProfile>();
  for (const chain of focusChains) {
    const text = chain.toLowerCase();
    if (text.includes("solana")) profiles.add("solana");
    else if (text.includes("base")) profiles.add("base");
    else if (text.includes("monad")) profiles.add("monad");
    else if (text.includes("ethereum") || text.includes("eth") || text.includes("evm")) profiles.add("ethereum");
  }
  return profiles.size === 1 ? [...profiles][0] : "mixed";
}

