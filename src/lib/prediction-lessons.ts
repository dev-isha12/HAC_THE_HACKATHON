// UNVALIDATED heuristics. These came from experiments on the three 2025 dev fixtures
// (Unite DeFi, Cannes, Taipei), whose "pre-event" context was partly written from the
// known winners and which GPT-5.5 may have seen in training. Treat them as hypotheses
// until the judge and generator tests in docs/sniper-plan.md confirm or reject them.
//
// Removed in Phase 0 (Dec 2026): a lesson that told the model to reuse exact 2025 winner
// mechanisms ("SMS crypto transfer", "private browsing wallet", ...) and a lesson forcing a
// local-payments idea whenever regional context exists (derived from one Taipei winner).
export const PREDICTION_LESSONS = [
  "Primary rule: sponsor/bounty track wording is binding. If a track names a protocol/API/chain, propose direct implementations of that exact surface, not adjacent apps.",
  "Generate ideas from exact bounty tracks before mined chain problems. Problems support the pitch; bounties decide fit.",
  "Combine exact bounty text with sponsor capability intelligence. A sponsor's APIs and past reward patterns should shape the idea implementation, not just the pitch.",
  "Direct sponsor API/protocol integration usually beats broad generic products when sponsor tracks are explicit.",
  "Concrete infrastructure integrations beat broad generic DeFi assistants.",
  "For broad ETHGlobal-style events, cover the active narratives explicitly: consumer/social/payment, privacy/security, cross-chain, AI/DeFi, and simple demos with clear user stories.",
  "Prefer concrete demo artifacts over categories: adapters, modules, test harnesses, wallets, proof flows, checkout flows, games, simulators, or checkout experiences.",
  "For Ethereum IRL events, model format matters: high demo bias and consumer story bias can beat abstract infrastructure, while online sponsor hackathons reward deeper protocol integrations.",
  "For ETHGlobal city hackathons, include EIP/account-abstraction wallet UX, privacy/security, cross-chain, AI/DeFi, and consumer/payment narratives only when they match the event timing.",
  "If previous winner or judge evidence is unavailable, say unknown instead of inventing judge preferences.",
];

export function formatPredictionLessons(): string {
  return [
    "Heuristics from earlier experiments (not yet validated on held-out events):",
    ...PREDICTION_LESSONS.map((lesson) => `- ${lesson}`),
  ].join("\n");
}
