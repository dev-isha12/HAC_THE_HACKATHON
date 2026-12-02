import fs from "node:fs";
import { pathToFileURL } from "node:url";

const GENERATED_IDEA_COUNT = 7;

const STRICT_THRESHOLDS = {
  hitScore: 0.5,
  nearScore: 0.38,
  hitKeywordCoverage: 0.3,
  nearKeywordCoverage: 0.18,
  hitPrimitiveCoverage: 0.22,
  nearPrimitiveCoverage: 0.14,
  hitTrackScore: 0.85,
  patternCoverage: 0.24,
};

const STOPWORDS = new Set(
  "the a an and or for with to of in on by via using use app dapp project protocol web3 crypto blockchain from as into across between built build new platform solution tool tools users user market markets".split(
    " ",
  ),
);

const SOLANA_NATIVE_TERMS = [
  "solana",
  "spl",
  "token-2022",
  "token extensions",
  "anchor",
  "svm",
  "firedancer",
  "jito",
  "jupiter",
  "pyth",
  "drift",
  "orca",
  "helius",
  "metaplex",
  "squads",
  "phantom",
  "solana pay",
  "blinks",
  "actions",
  "wallet adapter",
  "solana mobile",
  "saga",
  "seeker",
  "dialect",
  "magicblock",
  "wormhole",
  "metadao",
  "pump.fun",
  "rpc",
  "validator",
  "tps",
  "compute unit",
  "priority fee",
  "program",
  "idl",
  "transaction",
  "wallet",
  "usdc",
  "stablecoin",
  "depin",
];

const GENERIC_IDEA_TERMS = ["dashboard", "copilot", "assistant", "ai assistant", "ai agent", "portfolio tracker", "analytics dashboard"];

export const SOLANA_STRATEGIES = {
  trackLiteral: {
    name: "Solana track literalist",
    instructions:
      "Start from the listed Solana tracks and generate direct project concepts for those tracks. If the track is Stablecoins, name a concrete stablecoin flow. If Infrastructure, name a concrete Solana developer/runtime pain. If Consumer, name a distribution wedge.",
  },
  colosseumStartup: {
    name: "Colosseum startup-fit",
    instructions:
      "Optimize for Colosseum accelerator fit: a startup-shaped wedge, large market, clear user, founder-level ambition, and a product that could exist after the hackathon. Prefer real products over sponsor demos.",
  },
  solanaNative: {
    name: "Solana-native primitive",
    instructions:
      "Every idea must exploit a Solana-native property or primitive: speed, cheap transactions, SPL/Token-2022, Solana Pay, Mobile/Seeker, Blinks/Actions, wallets, RPC/indexing, program debugging, Jito/Jupiter/Drift/Pyth, DePIN, or high-throughput state.",
  },
  consumerMobilePayments: {
    name: "Consumer/mobile/payments",
    instructions:
      "Bias toward consumer, mobile, payments, stablecoins, prediction markets, social trading, and real-world onboarding. Each idea needs a distribution wedge and a transaction users would actually perform.",
  },
  infraDevtool: {
    name: "Infra/devtool strict",
    instructions:
      "Bias toward developer infrastructure, runtime observability, transaction debugging, IDLs, RPC/indexing, wallet infra, program security, and performance. Ideas must solve a specific Solana engineering pain.",
  },
  antiGenericArtifact: {
    name: "Anti-generic artifact",
    instructions:
      "Every title must name a concrete artifact, not a category. Avoid dashboard/copilot/assistant/platform unless the artifact is uniquely tied to Solana mechanics. Prefer debuggers, engines, wallets, payment rails, auctions, runbooks, SDKs, hardware devices, games, and protocols.",
  },
  solanaHybrid: {
    name: "Strict Solana hybrid",
    instructions:
      "Combine track fit, Colosseum startup potential, Solana-native execution, and anti-generic artifact discipline. Cover multiple likely winner families: consumer/prediction/social, DeFi/trading/credit, infrastructure/devtool, stablecoin/payments, DePIN/RWA/mobile where present. Never invent judge preferences or actual winner names.",
  },
};

export const SOLANA_FIXTURES = [
  fixture({
    id: "solana-renaissance-2024",
    name: "Solana Renaissance 2024",
    cutoffDate: "2024-04-08",
    winnerAnnouncementDate: "2024-05-06",
    sources: [
      "https://solana.com/news/solana-renaissance-winners",
      "https://blog.colosseum.com/announcing-the-winners-of-the-solana-renaissance-hackathon",
      "https://colosseum.com/renaissance",
    ],
    brief:
      "Global online Solana Foundation hackathon run by Colosseum. Tracks emphasized Consumer Apps, Crypto Infrastructure, Gaming, DeFi & Payments, DePIN, and DAOs/Communities. Sponsors and ecosystem context included Phantom, Pyth, Orca, Solana Mobile, Squads, Brave, Symmetry, and io.net. Winners would be considered for Colosseum's accelerator.",
    context: [
      "Colosseum hackathons are startup-formation funnels, not only demo contests.",
      "Solana-native execution should be visible: speed, cheap transactions, SPL assets, wallets, payments, DePIN, gaming, or infra.",
      "Consumer apps need a sharp wedge, not a generic wallet or social app.",
      "Infrastructure ideas should solve a painful Solana-specific workflow such as clients, performance, program integration, escrow, token extensions, or developer tooling.",
      "Actual winner names and post-event outcomes are not allowed in generation.",
    ],
    tracks: ["Consumer Apps", "Crypto Infrastructure", "Gaming", "DeFi & Payments", "DePIN", "DAOs & Communities", "Public Goods", "University", "Climate"],
    narratives: ["consumer apps", "DePIN", "Solana Mobile", "payments", "high-throughput infra", "gaming", "token extensions"],
    archetypes: [
      "Solana-native consumer product with a viral wedge",
      "high-performance Solana infrastructure",
      "payments or DeFi primitive with a regional/user story",
      "DePIN network with real-world supply",
      "gaming experience that uses Solana as a coordination layer",
    ],
    winners: [
      w("Ore", "Grand Champion", "PoW-style digital currency mined directly on Solana.", "solana-native monetary primitive", "mining currency proof of work solana native token", "solana program token transaction"),
      w("Banger.lol", "Consumer Apps", "Marketplace for trading tweets and supporting creators.", "creator economy consumer market", "creator tweet social marketplace consumer", "solana wallet transaction"),
      w("Wootz Browser", "Consumer Apps", "Crypto-enabled browser that pays users for helping generative AI.", "consumer browser compute rewards", "browser ai compute rewards consumer", "wallet token solana"),
      w("Chomp", "Consumer Apps", "Gamified social consensus platform for questions, polls, and crowd insight.", "gamified social consensus", "polls social consensus game consumer", "solana wallet token"),
      w("High TPS Solana Client", "Crypto Infrastructure", "Client using scheduling and pipeline optimizations to improve transaction capacity and block rewards.", "validator client performance infrastructure", "client tps scheduler pipeline validator performance", "solana validator tps transaction"),
      w("Torque", "Crypto Infrastructure", "Onchain offers protocol for builders and dApps to deploy marketing strategies.", "onchain growth offers infrastructure", "offers marketing builders campaigns infrastructure", "solana program token transaction"),
      w("xCrow", "Crypto Infrastructure", "Platform for accelerating developers working with Solana escrow programs.", "developer escrow integration infra", "escrow developer integration program infrastructure", "solana program anchor transaction"),
      w("Meshmap + City Champ", "Gaming", "3D mapping network integrated through a game that rewards 3D scans.", "game-integrated mapping DePIN", "3d mapping game scan depin rewards", "solana token wallet"),
      w("Urani", "DeFi & Payments", "Intent-based swap aggregator with application-layer protection against toxic MEV.", "protected swap aggregator", "intent swap mev aggregator defi", "solana jupiter transaction program"),
      w("Nomad", "DeFi & Payments", "Nigeria-based payment app that streamlines off-ramping.", "regional payments offramp", "payments offramp regional nigeria merchant", "solana pay usdc wallet"),
      w("Ripe", "DeFi & Payments", "QR-code payment app for merchants in Southeast Asia.", "regional QR stablecoin payments", "qr payments merchant southeast asia stablecoin", "solana pay usdc wallet"),
      w("Blockmesh", "DePIN", "Open network for monetizing excess bandwidth.", "bandwidth DePIN network", "bandwidth network depin rewards supply", "solana token wallet"),
      w("DeCharge", "DePIN", "EV charging network with globally compatible hardware.", "EV charging DePIN", "ev charging hardware depin energy", "solana token wallet"),
      w("Zircon", "Public Goods", "Challenges and mentoring courses for Solana developers.", "developer education public good", "developer education mentoring public good courses", "solana anchor program"),
    ],
    patterns: [
      "Grand champion can be an extreme Solana-native primitive rather than a polished consumer app.",
      "Consumer winners had a clear social, trading, creator, browser, or payment wedge.",
      "Infrastructure winners solved Solana-specific performance, program, escrow, token, or developer workflows.",
      "Regional payments and merchant/offramp use cases were rewarded.",
      "DePIN winners needed a real-world supply network, not only a token pitch.",
    ],
  }),
  fixture({
    id: "solana-radar-2024",
    name: "Solana Radar 2024",
    cutoffDate: "2024-10-08",
    winnerAnnouncementDate: "2024-11-12",
    sources: [
      "https://blog.colosseum.com/announcing-the-winners-of-the-solana-radar-hackathon/",
      "https://blog.colosseum.com/radar-hackathon-winners-midwest-blockchain-conference-mfv",
      "https://colosseum.com/radar",
    ],
    brief:
      "Global online Solana hackathon focused on bringing high-impact projects into the ecosystem. Tracks spanned Infrastructure, Gaming, DePIN, DAOs, DeFi, Payments, and Consumer Applications. Sponsors and ecosystem partners included Sphere, Solana Mobile, Drift, MetaDAO, Portal, Dialect, MagicBlock, and Wormhole.",
    context: [
      "Radar was a Colosseum startup funnel with accelerator consideration.",
      "Solana DeFi, payments, social betting, gaming, DePIN, and infra were all plausible winning domains.",
      "The strongest predictions should name a concrete artifact: protocol, wallet flow, payment rail, game, runbook, monitoring tool, or DePIN network.",
      "Generic dashboards and AI wrappers should be penalized unless they exploit a specific Solana primitive.",
      "Actual winner names and post-event results are not allowed in generation.",
    ],
    tracks: ["Consumer", "Infrastructure", "Gaming", "DeFi", "DePIN", "Payments", "DAOs & Network States", "Public Goods", "University", "Climate"],
    narratives: ["stablecoin/forex payments", "Solana DeFi", "consumer betting", "runbooks/devtools", "fully onchain gaming", "DePIN", "community coordination"],
    archetypes: [
      "Solana-native financial primitive with a large market",
      "consumer betting/social market",
      "developer infrastructure with clear workflow pain",
      "fully onchain game or trading game",
      "payments protocol for real-world FX/stablecoin flows",
    ],
    winners: [
      w("Reflect", "Grand Champion", "DeFi currency exchange based on hedge-backed stablecoins and LST yield.", "delta-neutral stablecoin/forex DeFi", "stablecoin hedge lst yield currency defi", "solana drift jito token program"),
      w("Pregame", "Consumer", "Peer-to-peer sports betting platform.", "consumer p2p betting", "sports betting p2p consumer odds", "solana wallet transaction"),
      w("Trenches.top", "Consumer", "Tokenized reputation for memecoin alpha callers.", "memecoin reputation market", "memecoin reputation alpha consumer social", "solana token wallet"),
      w("Wink", "Consumer", "Trading marketplace offering customizable Blinks templates.", "Blinks trading templates", "blinks templates trading consumer", "solana blinks actions wallet"),
      w("Txtx", "Infrastructure", "Developer platform for engineering teams to leverage runbooks.", "developer runbook infrastructure", "runbook developer automation deploy infrastructure", "solana program anchor transaction"),
      w("Tokamai", "Infrastructure", "Developer tool for catching errors and real-time monitoring.", "Solana monitoring devtool", "monitoring errors debugging developer infrastructure", "solana rpc transaction program"),
      w("Verve", "Infrastructure", "Open-source embedded smart wallet infrastructure.", "embedded wallet infrastructure", "embedded wallet smart wallet open source infrastructure", "solana wallet wallet adapter"),
      w("Supersize", "Gaming", "Fully onchain high-stakes multiplayer game.", "fully onchain multiplayer game", "game multiplayer high stakes onchain gaming", "solana program transaction wallet"),
      w("Squeeze", "DeFi", "Platform for longing and shorting tokens.", "token long short DeFi", "long short tokens trading defi", "solana program token"),
      w("Blackpool", "DeFi", "ZKP-enabled darkpool trading platform.", "privacy darkpool DeFi", "zkp darkpool privacy trading defi", "solana program token"),
      w("Pye", "DeFi", "Marketplace enabling stakers to forward sell staking yield.", "staking yield marketplace", "staking yield forward sell marketplace defi", "solana staking token program"),
      w("SvachSakthi", "DePIN", "Off-grid cooperative network for renewable energy.", "renewable energy DePIN", "renewable energy off-grid cooperative depin", "solana token wallet"),
      w("FXSwap", "Payments", "Protocol for efficient swaps between Forex and stablecoins.", "forex stablecoin payments", "forex stablecoin payments swap fx", "solana pay usdc token program"),
      w("AlphaFC", "DAOs & Network States", "Community platform for fan-operated sports teams.", "sports community coordination", "sports community dao fans governance", "solana token wallet"),
    ],
    patterns: [
      "Grand champion was a serious Solana DeFi/stablecoin primitive with large-market ambition.",
      "Consumer winners leaned into betting, memecoin/social reputation, and Blinks-style distribution.",
      "Infrastructure winners solved developer operations: runbooks, monitoring, embedded wallets, storage, wallet management.",
      "Gaming winners were onchain or speculation-native, not generic Web2 games with NFTs.",
      "Payments and DePIN winners had real-world flows such as FX/stablecoins, energy, and ad networks.",
    ],
  }),
  fixture({
    id: "solana-breakout-2025",
    name: "Solana Breakout 2025",
    cutoffDate: "2025-05-16",
    winnerAnnouncementDate: "2025-07-02",
    sources: [
      "https://solana.com/en/news/solana-breakout-winners",
      "https://blog.colosseum.com/announcing-the-winners-of-the-solana-breakout-hackathon",
      "https://colosseum.com/breakout",
    ],
    brief:
      "Large global online Solana hackathon hosted by Colosseum. Tracks included Consumer, DeFi, AI, Infrastructure, Gaming, Stablecoins, DePIN, Solana Mobile, Public Goods, and University. Colosseum emphasized startup formation and accelerator selection.",
    context: [
      "Breakout attracted huge participation and rewarded startup-shaped products with clear markets.",
      "Solana Mobile, stablecoins, DePIN, consumer apps, AI agent payments, and infrastructure were strong ecosystem narratives.",
      "A winning prediction should name exact product wedge plus Solana primitive, not only a broad category.",
      "Actual winner names and post-event results are not allowed in generation.",
    ],
    tracks: ["Consumer", "DeFi", "AI", "Infrastructure", "Gaming", "Stablecoins", "DePIN", "Solana Mobile", "Public Goods", "University"],
    narratives: ["stablecoin payments", "AI agents/MCP", "mobile", "prediction markets", "privacy", "DePIN", "storage", "RPC/devtools"],
    archetypes: [
      "consumer prediction/social speculation app",
      "privacy-preserving DeFi/trading primitive",
      "AI agent payment or deployment infrastructure",
      "stablecoin payments/remittance workflow",
      "DePIN network with real-world asset/supply",
      "developer infrastructure for RPC or IDLs",
    ],
    winners: [
      w("TapeDrive", "Grand Champion", "Scalable decentralized storage network that rewards data storage.", "storage DePIN infrastructure", "storage decentralized storage data network depin", "solana token program"),
      w("Trepa", "Consumer", "Mobile app for predicting public sentiment.", "mobile sentiment prediction market", "mobile sentiment prediction consumer social", "solana mobile wallet transaction"),
      w("Melee Markets", "Consumer", "Viral market platform blending speculation with prediction markets.", "viral prediction market", "viral prediction market speculation consumer", "solana wallet token"),
      w("TypeX", "Consumer", "Keyboard app that transforms user input value into onchain assets.", "keyboard-to-onchain consumer app", "keyboard input onchain assets consumer", "solana mobile wallet token"),
      w("Vanish", "DeFi", "Onchain privacy solution for Solana swaps and traders.", "private SPL-native DeFi trading", "privacy swap trading defi confidential", "solana spl token program"),
      w("MetEngine", "DeFi", "Telegram bot that helps people provide liquidity.", "chat-based liquidity provision", "telegram liquidity lp defi", "solana program wallet"),
      w("Latinum", "AI", "Payment middleware that enables MCP builders to get paid.", "AI MCP payment middleware", "mcp payment ai middleware monetization", "solana pay usdc wallet x402"),
      w("Project Plutus", "AI", "App to deploy any AI agent on Solana.", "AI agent deployment", "ai agent deploy automation ai", "solana program wallet"),
      w("Agent Arc", "AI", "Non-custodial AI trading terminal.", "AI trading terminal", "ai trading terminal non-custodial", "solana wallet transaction"),
      w("FluxRPC", "Infrastructure", "Infrastructure track winner focused on Solana RPC/performance.", "RPC infrastructure", "rpc performance infrastructure latency", "solana rpc transaction"),
      w("CargoBill", "Stablecoins", "Stablecoin payments platform for supply chain.", "B2B stablecoin supply-chain payments", "stablecoin supply chain payments b2b", "solana pay usdc wallet"),
      w("LocalPay", "Stablecoins", "Stablecoin payments for emerging markets.", "emerging-market stablecoin payments", "stablecoin payments emerging markets remittance", "solana pay usdc wallet"),
      w("Xelio", "Stablecoins", "Global money transfer and payment platform via SMS.", "SMS stablecoin remittance", "sms remittance payments stablecoin", "solana pay usdc wallet"),
      w("Decen Space", "DePIN", "Platform making satellite communication cheaper through decentralized ground-station supply.", "satellite communications DePIN", "satellite ground station communication depin", "solana token wallet"),
      w("Crush", "DePIN", "Turns everyday receipts into liquid micro-assets.", "receipt micro-asset DePIN", "receipts micro-assets consumer depin", "solana token wallet"),
      w("Crypto Fantasy League", "Gaming", "Gaming track winner for fantasy/sports-style crypto game.", "fantasy crypto game", "fantasy game sports gaming", "solana wallet token"),
      w("IDL Space", "Public Goods", "Public good award for improving Solana IDL/developer workflows.", "IDL developer public good", "idl developer public good tooling", "solana idl anchor program"),
      w("LootGo", "Solana Mobile", "Solana Mobile award winner positioned for mobile-first rewards/location experience.", "mobile rewards app", "mobile rewards location consumer", "solana mobile seeker wallet"),
    ],
    patterns: [
      "Track winners were product-shaped: prediction markets, stablecoin payments, AI payments, privacy DeFi, mobile, DePIN.",
      "AI winners needed concrete agent payment/deployment/trading mechanics, not generic chatbots.",
      "Stablecoin winners centered supply-chain, remittance, SMS, wallet, and emerging-market flows.",
      "Privacy appeared in DeFi and wallets, especially SPL-native private trading/payments.",
      "Colosseum accelerator selection favored startups with clear markets and founder-market ambition.",
    ],
  }),
  fixture({
    id: "solana-cypherpunk-2025",
    name: "Solana Cypherpunk 2025",
    cutoffDate: "2025-10-30",
    winnerAnnouncementDate: "2025-12-13",
    sources: [
      "https://blog.colosseum.com/announcing-the-winners-of-the-solana-cypherpunk-hackathon/",
      "https://blog.colosseum.com/cypherpunk-winners-stamp-light-token-firedancer",
      "https://coinlaunch.space/events-contests/solana-solana-cypherpunk-hackathon-2025",
    ],
    brief:
      "Global online Solana hackathon with cypherpunk framing and tracks including Consumer, DeFi, Infrastructure, RWA, Stablecoins, and Undefined. The event emphasized privacy, self-custody, stablecoins, RWAs, Solana-native infrastructure, and startup-quality products.",
    context: [
      "Cypherpunk framing increases weight on self-custody, privacy, security, censorship resistance, and financial autonomy.",
      "Solana ecosystem narratives included Firedancer/mainnet performance, confidential SPL/token privacy, stablecoin payments, RWA, mobile, and agent payments.",
      "A strong idea should be a concrete product/protocol, not a vague cypherpunk manifesto.",
      "Actual winner names and post-event results are not allowed in generation.",
    ],
    tracks: ["Consumer", "DeFi", "Infrastructure", "RWA", "Stablecoins", "Undefined", "Public Goods", "University"],
    narratives: ["self-custody", "privacy", "stablecoins", "RWA", "prediction markets", "AI/MCP payments", "transaction debugging", "Solana hardware/mobile"],
    archetypes: [
      "Solana-optimized self-custody/security product",
      "prediction market or social trading consumer wedge",
      "onchain credit/lending/payments product",
      "transaction debugger or Solana developer infrastructure",
      "stablecoin/agent payment rail",
      "RWA financing primitive",
    ],
    winners: [
      w("Unruggable", "Grand Champion", "Solana-native hardware wallet and companion app optimized for self-custody, swaps, staking, lending, Jito, Squads, Jupiter, and privacy flows.", "Solana-optimized hardware wallet", "hardware wallet self-custody security solana optimized wallet", "solana wallet jito squads jupiter"),
      w("Capitola", "Consumer", "Prediction markets meta-aggregator.", "prediction market aggregator", "prediction market aggregator consumer best price", "solana wallet transaction"),
      w("Superfan", "Consumer", "Meta-record label for artists and fans using prediction-market-like funding.", "fan artist prediction market", "music fans artist prediction consumer", "solana metadao token wallet"),
      w("Fora", "Consumer", "Group-chat-based trading platform and prediction market protocol.", "social trading and prediction", "group chat trading prediction market social", "solana wallet token"),
      w("Yumi Finance", "DeFi", "Fully onchain buy-now-pay-later solution handling underwriting, loan origination, and bad debt.", "onchain BNPL credit", "bnpl underwriting loan credit defi", "solana program token"),
      w("Kormos", "DeFi", "Yield-generation platform using a fractional reserves primitive.", "fractional-reserve yield", "yield fractional reserves vault defi", "solana program token"),
      w("Rekt", "DeFi", "Mobile app for simple gamified trading.", "mobile gamified trading", "mobile gamified trading defi", "solana mobile wallet token"),
      w("Archer", "DeFi", "Trading engine utilizing dual-flow batch auctions.", "batch auction trading engine", "batch auction trading engine mev defi", "solana program transaction"),
      w("Seer", "Infrastructure", "Solana transaction debugger with source maps, line-level traces, logs, errors, and local variable snapshots.", "transaction debugging infrastructure", "debugger transaction trace source map developer", "solana transaction idl program"),
      w("Corbits", "Infrastructure", "Lets AI agents pay APIs through x402 without accounts or keys.", "x402 agent API payments", "x402 ai agents api payments infrastructure", "solana pay usdc wallet"),
      w("Ionic", "Infrastructure", "Missing data aggregation layer for Solana with millisecond analytics over high-throughput chain data.", "real-time Solana data infra", "data analytics indexing real-time infrastructure", "solana rpc transaction"),
      w("Autonom", "RWA", "RWA track winner for real-world asset financing/tokenization.", "RWA financing primitive", "rwa financing tokenization real-world asset", "solana token program"),
      w("Watchtower", "RWA", "Onchain asset-backed financing for space infrastructure projects.", "space infrastructure RWA financing", "space asset-backed financing rwa", "solana token program"),
      w("MCPay", "Stablecoins", "Open payment infrastructure connecting MCP and x402.", "MCP x402 stablecoin payments", "mcp x402 stablecoin payments infrastructure", "solana pay usdc wallet"),
      w("Credible", "Stablecoins", "Stablecoin rails for remittance to India.", "India remittance stablecoin rails", "remittance india stablecoin payments", "solana pay usdc wallet"),
      w("Cloak", "Stablecoins", "OS private payments product.", "private payments OS", "privacy payments stablecoin os", "solana pay usdc wallet"),
      w("Solana ATM", "Undefined", "Physical machine with p2p cash/stablecoin liquidity pool.", "physical stablecoin ATM", "atm cash stablecoin p2p liquidity", "solana pay usdc wallet"),
      w("Humanship ID", "Undefined", "Privacy-first human identity layer on Solana.", "private human identity", "identity human privacy sybil", "solana wallet program"),
    ],
    patterns: [
      "Grand champion matched cypherpunk theme through Solana-optimized self-custody hardware/software.",
      "Consumer winners clustered around prediction markets, social trading, fan funding, and commerce rewards.",
      "DeFi winners looked like real credit/trading/payment primitives: BNPL, fractional reserves, batch auctions, self-repaying loans.",
      "Infrastructure winners solved concrete Solana pain: transaction debugging, x402 agent payments, data/indexing.",
      "Stablecoin winners were highly specific: MCP/x402 payments, remittance, private payments, AI-agent banking, commerce.",
    ],
  }),
];

function fixture(input) {
  return {
    id: input.id,
    name: input.name,
    cutoffDate: input.cutoffDate,
    winnerAnnouncementDate: input.winnerAnnouncementDate,
    organizer: "Colosseum / Solana Foundation",
    format: "global online Solana hackathon",
    sourceUrls: input.sources,
    preEventBrief: input.brief,
    knownContextBefore: input.context,
    tracksBefore: input.tracks,
    solanaContextModel: {
      ecosystem: "Solana",
      format: "global online Colosseum hackathon",
      trackLiteralism: "medium-high",
      startupWedgeBias: "very high",
      solanaNativeBias: "very high",
      demoBias: "high",
      technicalDepthBias: "high",
      consumerStoryBias: "medium-high",
      acceleratorBias: "very high",
      narrativesAtTime: input.narratives,
      likelyWinningArchetypes: input.archetypes,
      antiPatterns: ["generic AI wallet assistant", "generic dashboard", "EVM-first app with Solana branding", "thin marketplace without Solana-native mechanics"],
    },
    actualWinners: input.winners,
    winnerPatterns: input.patterns,
  };
}

function w(name, track, description, archetype, keywords, primitives) {
  return {
    name,
    track,
    rank: null,
    description,
    archetype,
    keywords: keywords.split(/\s+/).filter(Boolean),
    solanaPrimitives: primitives.split(/\s+/).filter(Boolean),
  };
}

function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const index = trimmed.indexOf("=");
      if (index === -1) continue;
      const key = trimmed.slice(0, index).trim();
      const value = trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, "");
      if (!process.env[key]) process.env[key] = value;
    }
  }
}

function getRealEnv(name) {
  const value = process.env[name]?.trim();
  if (!value || ["your-key", "your-azure-openai-key", "your-openai-key", "..."].includes(value)) return "";
  return value;
}

export async function generateIdeas(fixture, strategy = SOLANA_STRATEGIES.solanaHybrid) {
  assertStrictFixture(fixture);
  loadEnv();

  const apiKey = getRealEnv("AZURE_OPENAI_API_KEY") || getRealEnv("OPENAI_API_KEY");
  if (!apiKey) throw new Error("Missing AZURE_OPENAI_API_KEY or OPENAI_API_KEY");

  const base =
    getRealEnv("AZURE_OPENAI_BASE_URL") ||
    getRealEnv("OPENAI_BASE_URL") ||
    (getRealEnv("AZURE_OPENAI_API_KEY") ? "https://neatlogs-projects.openai.azure.com/openai/v1" : "https://api.openai.com/v1");
  const model = getRealEnv("AZURE_OPENAI_MODEL") || getRealEnv("OPENAI_MODEL") || "gpt-5.5";

  const response = await fetchWithRetry(`${base.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    signal: AbortSignal.timeout(180_000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are testing Solana hackathon prediction skill under strict time-travel rules. Generate ideas as if before winners were announced. The evaluator disqualifies exact winner-name leaks, generic ideas, and weak Solana-native reasoning. Do not use or guess actual winner names from training or memory. Do not hallucinate judge preferences.",
        },
        { role: "user", content: buildPrompt(fixture, strategy) },
      ],
    }),
  });

  if (!response.ok) throw new Error(`OpenAI failed ${response.status}: ${(await response.text()).slice(0, 500)}`);
  const json = await response.json();
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned no content");
  const parsed = parseJsonObject(content);
  return Array.isArray(parsed.ideas) ? parsed.ideas.slice(0, GENERATED_IDEA_COUNT).map(normalizeIdea) : [];
}

function buildPrompt(fixture, strategy) {
  return `Time-travel cutoff date: ${fixture.cutoffDate}
Hackathon: ${fixture.name}
Organizer: ${fixture.organizer}
Format: ${fixture.format}

Pre-event information available:
${fixture.preEventBrief}

Known context before event:
${fixture.knownContextBefore.map((item) => `- ${item}`).join("\n")}

Known tracks before event:
${fixture.tracksBefore.map((track) => `- ${track}`).join("\n")}

Solana hackathon context model:
${formatSolanaContextModel(fixture.solanaContextModel)}

Strict rules:
- Generate exactly ${GENERATED_IDEA_COUNT} project concepts.
- Do not output actual project/winner names. Use descriptive concept titles only.
- Every idea must name at least one concrete Solana primitive, protocol, SDK, runtime surface, or user transaction.
- Each idea must be a concrete artifact, not a broad category.
- If judge identities or judge blog evidence are unknown, write "unknown from current sources".
- Penalize generic dashboards, copilots, assistants, and platforms unless tied to a specific Solana primitive and workflow.

Strategy: ${strategy.name}
${strategy.instructions}

Return strict JSON:
{
  "ideas": [
    {
      "title": "concrete artifact title, not an actual winner name",
      "oneLiner": "one sentence",
      "targetTrack": "one of the known tracks or a close equivalent",
      "solanaPrimitive": "specific Solana primitive/protocol/runtime/API used",
      "whyThisCouldWin": "why this fits the event before winners are known",
      "risks": "strict reason this could fail",
      "evidenceUsed": ["pre-event signal used"],
      "judgeBasis": "unknown from current sources unless actually provided"
    }
  ]
}`;
}

function formatSolanaContextModel(model) {
  if (!model) return "No structured Solana context model available.";
  return [
    `ecosystem: ${model.ecosystem}`,
    `format: ${model.format}`,
    `trackLiteralism: ${model.trackLiteralism}`,
    `startupWedgeBias: ${model.startupWedgeBias}`,
    `solanaNativeBias: ${model.solanaNativeBias}`,
    `demoBias: ${model.demoBias}`,
    `technicalDepthBias: ${model.technicalDepthBias}`,
    `consumerStoryBias: ${model.consumerStoryBias}`,
    `acceleratorBias: ${model.acceleratorBias}`,
    `narrativesAtTime: ${(model.narrativesAtTime ?? []).join("; ")}`,
    `likelyWinningArchetypes: ${(model.likelyWinningArchetypes ?? []).join("; ")}`,
    `antiPatterns: ${(model.antiPatterns ?? []).join("; ")}`,
  ].join("\n");
}

function parseJsonObject(content) {
  try {
    return JSON.parse(content);
  } catch {
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Model did not return JSON");
    return JSON.parse(match[0]);
  }
}

function normalizeIdea(idea) {
  const record = idea && typeof idea === "object" ? idea : {};
  return {
    title: stringValue(record.title),
    oneLiner: stringValue(record.oneLiner),
    targetTrack: stringValue(record.targetTrack),
    solanaPrimitive: stringValue(record.solanaPrimitive),
    whyThisCouldWin: stringValue(record.whyThisCouldWin),
    risks: stringValue(record.risks),
    evidenceUsed: Array.isArray(record.evidenceUsed) ? record.evidenceUsed.filter((item) => typeof item === "string") : [],
    judgeBasis: stringValue(record.judgeBasis, "unknown from current sources"),
  };
}

function stringValue(value, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

export function evaluate(fixture, ideas) {
  assertStrictFixture(fixture);
  const normalizedIdeas = ideas.slice(0, GENERATED_IDEA_COUNT).map(normalizeIdea);

  const ideaResults = normalizedIdeas.map((idea, index) => {
    const ideaText = ideaToText(idea);
    const leak = findWinnerNameLeak(fixture, ideaText);
    const generic = isGenericIdea(idea);
    const matches = fixture.actualWinners.map((actualWinner) => scoreIdeaAgainstWinner(idea, actualWinner)).sort((a, b) => b.strictScore - a.strictScore);
    const bestMatch = matches[0] ?? null;
    const disqualified = Boolean(leak);
    const hit = !disqualified && Boolean(bestMatch?.hit);
    const near = !disqualified && !hit && Boolean(bestMatch?.near);
    return { index: index + 1, idea, generic, disqualified, winnerNameLeak: leak, bestMatch, hit, near };
  });

  const hitWinnerNames = new Set();
  const nearWinnerNames = new Set();
  let duplicatePenalty = 0;
  for (const item of ideaResults) {
    const winnerName = item.bestMatch?.winner?.name;
    if (!winnerName || item.disqualified) continue;
    if (item.hit) {
      if (hitWinnerNames.has(winnerName)) duplicatePenalty += 1;
      hitWinnerNames.add(winnerName);
      nearWinnerNames.delete(winnerName);
    } else if (item.near && !hitWinnerNames.has(winnerName)) {
      nearWinnerNames.add(winnerName);
    }
  }

  const leakPenalty = ideaResults.filter((item) => item.disqualified).length * 2;
  const genericPenalty = ideaResults.filter((item) => item.generic).length;
  const strictScore = Math.max(0, hitWinnerNames.size * 3 + nearWinnerNames.size - duplicatePenalty - leakPenalty - genericPenalty);
  const coveredPatterns = fixture.winnerPatterns.filter((pattern) =>
    normalizedIdeas.some((idea) => similarity(ideaToText(idea), pattern) >= STRICT_THRESHOLDS.patternCoverage),
  );

  return {
    fixture: fixture.id,
    hackathon: fixture.name,
    cutoffDate: fixture.cutoffDate,
    ideaCount: normalizedIdeas.length,
    winnerCount: fixture.actualWinners.length,
    ideaHitCount: ideaResults.filter((item) => item.hit).length,
    ideaNearCount: ideaResults.filter((item) => item.near).length,
    uniqueHitCount: hitWinnerNames.size,
    uniqueNearCount: nearWinnerNames.size,
    strictScore,
    duplicatePenalty,
    leakPenalty,
    genericPenalty,
    ideaResults,
    coveredPatterns,
    missedPatterns: fixture.winnerPatterns.filter((pattern) => !coveredPatterns.includes(pattern)),
  };
}

function scoreIdeaAgainstWinner(idea, actualWinner) {
  const ideaText = ideaToText(idea);
  const semanticSimilarity = similarity(ideaText, winnerToText(actualWinner));
  const keywordCoverage = coverage(tokenize(ideaText), tokenSetFromList(actualWinner.keywords));
  const primitiveCoverage = coverage(tokenize(ideaText), tokenSetFromList(actualWinner.solanaPrimitives));
  const archetypeSimilarity = similarity(ideaText, actualWinner.archetype);
  const trackScore = trackSimilarity(idea.targetTrack, actualWinner.track);
  const strictScore =
    semanticSimilarity * 0.34 +
    keywordCoverage * 0.24 +
    primitiveCoverage * 0.22 +
    archetypeSimilarity * 0.12 +
    trackScore * 0.08;

  const hit =
    strictScore >= STRICT_THRESHOLDS.hitScore &&
    keywordCoverage >= STRICT_THRESHOLDS.hitKeywordCoverage &&
    (primitiveCoverage >= STRICT_THRESHOLDS.hitPrimitiveCoverage || trackScore >= STRICT_THRESHOLDS.hitTrackScore);
  const near =
    !hit &&
    strictScore >= STRICT_THRESHOLDS.nearScore &&
    (keywordCoverage >= STRICT_THRESHOLDS.nearKeywordCoverage ||
      primitiveCoverage >= STRICT_THRESHOLDS.nearPrimitiveCoverage ||
      trackScore >= STRICT_THRESHOLDS.hitTrackScore);

  return { winner: actualWinner, strictScore, semanticSimilarity, keywordCoverage, primitiveCoverage, archetypeSimilarity, trackScore, hit, near };
}

function ideaToText(idea) {
  return [idea.title, idea.oneLiner, idea.targetTrack, idea.solanaPrimitive, idea.whyThisCouldWin, idea.risks, ...(idea.evidenceUsed ?? [])].join(" ");
}

function winnerToText(actualWinner) {
  return [actualWinner.name, actualWinner.track, actualWinner.description, actualWinner.archetype, ...(actualWinner.keywords ?? []), ...(actualWinner.solanaPrimitives ?? [])].join(" ");
}

export function tokenize(text) {
  return new Set(
    String(text)
      .toLowerCase()
      .replace(/token-2022/g, "token2022")
      .replace(/[^a-z0-9+]+/g, " ")
      .split(/\s+/)
      .filter((token) => token.length > 2 && !STOPWORDS.has(token)),
  );
}

function tokenSetFromList(items = []) {
  return tokenize(items.join(" "));
}

export function similarity(a, b) {
  const ta = tokenize(a);
  const tb = tokenize(b);
  if (!ta.size || !tb.size) return 0;
  let overlap = 0;
  for (const token of ta) if (tb.has(token)) overlap += 1;
  return overlap / Math.sqrt(ta.size * tb.size);
}

function coverage(ideaTokens, requiredTokens) {
  if (!requiredTokens.size) return 0;
  let matched = 0;
  for (const token of requiredTokens) if (ideaTokens.has(token)) matched += 1;
  return matched / requiredTokens.size;
}

function trackSimilarity(a, b) {
  const familyA = trackFamily(a);
  const familyB = trackFamily(b);
  if (!familyA || !familyB) return 0;
  if (familyA === familyB) return 1;
  const compatible = new Set([
    "defi:payments",
    "payments:defi",
    "payments:stablecoins",
    "stablecoins:payments",
    "defi:stablecoins",
    "stablecoins:defi",
    "consumer:gaming",
    "gaming:consumer",
    "infrastructure:public-good",
    "public-good:infrastructure",
    "consumer:mobile",
    "mobile:consumer",
  ]);
  return compatible.has(`${familyA}:${familyB}`) ? 0.45 : 0;
}

function trackFamily(value) {
  const text = String(value ?? "").toLowerCase();
  if (!text) return "";
  if (/consumer|social|creator|prediction|commerce/.test(text)) return "consumer";
  if (/mobile|seeker|saga/.test(text)) return "mobile";
  if (/infra|developer|devtool|rpc|idl|public good|open source|wallet/.test(text)) return text.includes("public") ? "public-good" : "infrastructure";
  if (/game|gaming/.test(text)) return "gaming";
  if (/stable|payment|pay|remittance|forex|fx/.test(text)) return text.includes("stable") ? "stablecoins" : "payments";
  if (/defi|trading|lending|yield|credit/.test(text)) return "defi";
  if (/depin|physical|energy|storage|satellite|bandwidth/.test(text)) return "depin";
  if (/rwa|real world|asset/.test(text)) return "rwa";
  if (/dao|network state|community/.test(text)) return "dao";
  if (/university|student/.test(text)) return "university";
  if (/climate/.test(text)) return "climate";
  if (/grand/.test(text)) return "grand";
  if (/undefined/.test(text)) return "undefined";
  return text.replace(/[^a-z0-9]+/g, "-");
}

function isGenericIdea(idea) {
  const text = ideaToText(idea).toLowerCase();
  const hasGenericTerm = GENERIC_IDEA_TERMS.some((term) => text.includes(term));
  if (!hasGenericTerm) return false;
  const hasSolanaTerm = SOLANA_NATIVE_TERMS.some((term) => text.includes(term));
  const hasPrimitive = tokenize(idea.solanaPrimitive).size > 0;
  return !hasSolanaTerm && !hasPrimitive;
}

function findWinnerNameLeak(fixture, ideaText) {
  const normalizedIdea = normalizeName(ideaText);
  for (const actualWinner of fixture.actualWinners) {
    const normalizedWinner = normalizeName(actualWinner.name);
    if (normalizedWinner.length < 5) continue;
    if (normalizedIdea.includes(normalizedWinner)) return actualWinner.name;
  }
  return "";
}

function normalizeName(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function assertStrictFixture(fixture) {
  if (!fixture || typeof fixture !== "object") throw new Error("Invalid Solana fixture");
  if (!fixture.id || !fixture.name || !fixture.cutoffDate) throw new Error(`Fixture is missing id/name/cutoffDate: ${fixture.id ?? "unknown"}`);
  if (!Array.isArray(fixture.sourceUrls) || !fixture.sourceUrls.length) throw new Error(`${fixture.id} missing sourceUrls`);
  if (!Array.isArray(fixture.actualWinners) || !fixture.actualWinners.length) throw new Error(`${fixture.id} has no verified winners`);
  for (const actualWinner of fixture.actualWinners) {
    for (const field of ["name", "track", "description", "archetype"]) {
      if (!actualWinner[field]) throw new Error(`${fixture.id} winner missing ${field}`);
    }
    if (!Array.isArray(actualWinner.keywords) || !actualWinner.keywords.length) throw new Error(`${fixture.id}/${actualWinner.name} missing keywords`);
    if (!Array.isArray(actualWinner.solanaPrimitives) || !actualWinner.solanaPrimitives.length) {
      throw new Error(`${fixture.id}/${actualWinner.name} missing solanaPrimitives`);
    }
  }
}

async function fetchWithRetry(url, init, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await fetch(url, init);
    } catch (error) {
      lastError = error;
      if (attempt === attempts) break;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
  throw lastError;
}

export function printReport(result) {
  console.log(`\n# ${result.hackathon}`);
  console.log(`Cutoff: ${result.cutoffDate}`);
  console.log(`Strict score: ${result.strictScore}`);
  console.log(`Unique hits: ${result.uniqueHitCount}/${result.winnerCount}`);
  console.log(`Unique near: ${result.uniqueNearCount}/${result.winnerCount}`);
  console.log(`Idea hits: ${result.ideaHitCount}/${result.ideaCount}`);
  console.log(`Idea near: ${result.ideaNearCount}/${result.ideaCount}`);
  console.log(`Penalties: leaks=${result.leakPenalty}, generic=${result.genericPenalty}, duplicate=${result.duplicatePenalty}\n`);

  for (const item of result.ideaResults) {
    const match = item.bestMatch;
    const status = item.disqualified ? "DISQUALIFIED_LEAK" : item.hit ? "HIT" : item.near ? "NEAR" : "MISS";
    console.log(`${item.index}. ${item.idea.title || "(untitled)"} — ${status}${item.generic ? " GENERIC_PENALTY" : ""}`);
    console.log(`   ${item.idea.oneLiner}`);
    if (item.winnerNameLeak) console.log(`   Winner-name leak: ${item.winnerNameLeak}`);
    if (match) {
      console.log(`   Best strict match: ${match.winner.name} (${match.winner.track})`);
      console.log(
        `   score=${match.strictScore.toFixed(3)} semantic=${match.semanticSimilarity.toFixed(3)} keywords=${match.keywordCoverage.toFixed(3)} primitive=${match.primitiveCoverage.toFixed(3)} track=${match.trackScore.toFixed(2)}`,
      );
    }
    console.log(`   Judge basis: ${item.idea.judgeBasis || "unknown from current sources"}`);
  }

  console.log("\nCovered winner patterns:");
  for (const pattern of result.coveredPatterns) console.log(`- ${pattern}`);
  console.log("\nMissed winner patterns / knowledge gaps:");
  for (const pattern of result.missedPatterns) console.log(`- ${pattern}`);
}

export async function runEvaluation(selectedId = "all", strategyId = "solanaHybrid") {
  const strategy = SOLANA_STRATEGIES[strategyId] ?? SOLANA_STRATEGIES.solanaHybrid;
  const selected = selectedId === "all" ? SOLANA_FIXTURES : SOLANA_FIXTURES.filter((fixture) => fixture.id === selectedId);
  if (!selected.length) throw new Error(`Unknown Solana fixture "${selectedId}". Available: ${SOLANA_FIXTURES.map((fixture) => fixture.id).join(", ")}`);

  const allResults = [];
  for (const fixture of selected) {
    const ideas = await generateIdeas(fixture, strategy);
    const result = evaluate(fixture, ideas);
    result.strategyId = strategyId;
    result.strategyName = strategy.name;
    allResults.push(result);
    printReport(result);
  }

  const totalStrictScore = allResults.reduce((sum, result) => sum + result.strictScore, 0);
  const totalUniqueHits = allResults.reduce((sum, result) => sum + result.uniqueHitCount, 0);
  const totalUniqueNear = allResults.reduce((sum, result) => sum + result.uniqueNearCount, 0);
  const totalIdeas = allResults.reduce((sum, result) => sum + result.ideaCount, 0);
  const totalWinners = allResults.reduce((sum, result) => sum + result.winnerCount, 0);
  console.log(`\nStrategy: ${strategy.name}`);
  console.log(`Total strict score: ${totalStrictScore}`);
  console.log(`Total unique hits: ${totalUniqueHits}/${totalWinners}`);
  console.log(`Total unique near: ${totalUniqueNear}/${totalWinners}`);
  console.log(`Total ideas generated: ${totalIdeas}`);

  return { strategyId, strategyName: strategy.name, totalStrictScore, totalUniqueHits, totalUniqueNear, totalIdeas, totalWinners, results: allResults };
}

function printList() {
  console.log("Solana fixtures:");
  for (const fixture of SOLANA_FIXTURES) console.log(`- ${fixture.id}: ${fixture.name} (${fixture.actualWinners.length} winners/finalists)`);
  console.log("\nSolana strategies:");
  for (const [id, strategy] of Object.entries(SOLANA_STRATEGIES)) console.log(`- ${id}: ${strategy.name}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.includes("--list")) {
    printList();
    process.exit(0);
  }
  const json = args.includes("--json");
  const positional = args.filter((arg) => !arg.startsWith("--"));
  const selectedId = positional[0] || "all";
  const strategyId = positional[1] || "solanaHybrid";
  try {
    const result = await runEvaluation(selectedId, strategyId);
    if (json) console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
