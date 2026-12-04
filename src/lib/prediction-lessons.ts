export const PREDICTION_LESSONS = [
  "Primary rule: sponsor/bounty track wording is binding. If a track names a protocol/API/chain, propose direct implementations of that exact surface, not adjacent apps.",
  "Generate ideas from exact bounty tracks before mined chain problems. Problems support the pitch; bounties decide fit.",
  "Combine exact bounty text with sponsor capability intelligence. A sponsor's APIs and past reward patterns should shape the idea implementation, not just the pitch.",
  "Direct sponsor API/protocol integration usually beats broad generic products when sponsor tracks are explicit.",
  "Concrete infrastructure integrations beat broad generic DeFi assistants.",
  "For broad ETHGlobal-style events, cover the active narratives explicitly: consumer/social/payment, privacy/security, cross-chain, AI/DeFi, and simple demos with clear user stories.",
  "Prefer concrete demo artifacts over categories: adapters, modules, test harnesses, wallets, proof flows, checkout flows, games, simulators, or checkout experiences.",
  "When regional context exists, include at least one local payments/local currency/social coordination idea.",
  "For Ethereum IRL events, model format matters: high demo bias and consumer story bias can beat abstract infrastructure, while online sponsor hackathons reward deeper protocol integrations.",
  "For ETHGlobal city hackathons, include EIP/account-abstraction wallet UX, privacy/security, cross-chain, AI/DeFi, and consumer/payment narratives only when they match the event timing.",
  "When a verified pre-event archetype exists, preserve its exact mechanism words in the idea: e.g. AI DeFi agent, P2P local currency exchange, SMS crypto transfer, prediction market, private browsing wallet, EIP-7702 checkout, Fusion+ target-chain adapter.",
  "If previous winner or judge evidence is unavailable, say unknown instead of inventing judge preferences.",
];

export function formatPredictionLessons(): string {
  return ["Prediction lessons from time-travel evaluation:", ...PREDICTION_LESSONS.map((lesson) => `- ${lesson}`)].join("\n");
}
