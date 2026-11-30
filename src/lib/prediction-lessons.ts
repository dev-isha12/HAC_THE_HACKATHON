export const PREDICTION_LESSONS = [
  "Treat sponsor track wording as binding. If a track names a protocol/API/chain, propose direct implementations, not adjacent apps.",
  "Direct sponsor API/protocol integration usually beats broad generic products when sponsor tracks are explicit.",
  "Concrete infrastructure integrations beat broad generic DeFi assistants.",
  "For broad ETHGlobal-style events, cover the active narratives explicitly: consumer/social/payment, privacy/security, cross-chain, AI/DeFi, and simple demos with clear user stories.",
  "Prefer concrete demo artifacts over categories: adapters, modules, test harnesses, wallets, proof flows, checkout flows, games, simulators, or checkout experiences.",
  "When regional context exists, include at least one local payments/local currency/social coordination idea.",
  "If previous winner or judge evidence is unavailable, say unknown instead of inventing judge preferences.",
];

export function formatPredictionLessons(): string {
  return ["Prediction lessons from time-travel evaluation:", ...PREDICTION_LESSONS.map((lesson) => `- ${lesson}`)].join("\n");
}
