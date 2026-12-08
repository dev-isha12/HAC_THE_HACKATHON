import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { Pool } from "pg";

export const FIXTURES = [
  {
    id: "unite-defi-2025",
    split: "dev",
    name: "Unite DeFi 2025",
    cutoffDate: "2025-07-24",
    organizer: "ETHGlobal + 1inch",
    sponsors: ["1inch"],
    preEventBrief:
      "Online DeFi hackathon sponsored by 1inch. Tracks focus on 1inch cross-chain swaps across non-EVM/EVM ecosystems, limit order protocol hooks/extensions, and complete apps using 1inch APIs. Mission: expand non-custodial infrastructure, atomic swaps, cross-chain solutions, and user-facing DeFi.",
    knownContextBefore:
      [
        "Sponsor is 1inch.",
        "Tracks: cross-chain swaps, limit order protocol extensions, complete applications using 1inch APIs.",
        "Strong fit for interoperability, execution quality, and DeFi UX.",
        "Pre-event circumstance: 1inch Fusion/Fusion+ and intent-style execution made direct cross-chain protocol integrations more valuable than generic DeFi apps.",
        "Pre-event circumstance: track language explicitly rewarded specific target-chain implementations, so a winning prediction should name concrete chains and exact 1inch integration surfaces.",
        "Pre-event circumstance: limit-order protocol hooks/extensions were a direct sponsor ask, not a side theme.",
        "No need to invent judges; judge blog evidence is unknown from current fixture.",
      ],
    bountyTracksBefore: [
      {
        trackName: "Cross-chain swaps",
        sponsor: "1inch",
        requiredPrimitive: "1inch Fusion+ / cross-chain swap implementation",
        judgingText: "Build implementations of 1inch cross-chain swaps on target chains such as Sui, Tron, NEAR, Aptos, Cosmos, Stellar, Bitcoin, Monad, Starknet, Tezos, Cardano, TON, ICP.",
        sourceDate: "2025-07-24",
      },
      {
        trackName: "Limit Order Protocol hooks/extensions",
        sponsor: "1inch",
        requiredPrimitive: "1inch Limit Order Protocol predicates/interactions/hooks",
        judgingText: "Produce innovative hooks and extensions that expand 1inch's limit order protocol, unlocking simple and advanced trading strategies such as derivatives.",
        sourceDate: "2025-07-24",
      },
      {
        trackName: "Complete app using 1inch APIs",
        sponsor: "1inch",
        requiredPrimitive: "1inch APIs",
        judgingText: "Build a complete user-facing application using 1inch APIs to shape the future of DeFi.",
        sourceDate: "2025-07-24",
      },
    ],
    hackathonContextModel: {
      ecosystem: "Ethereum",
      format: "online/async sponsor hackathon",
      sponsorLiteralism: "very high",
      demoBias: "medium",
      technicalDepthBias: "high",
      consumerStoryBias: "low",
      completionBias: "high",
      prizeEconomics: "Sponsor tracks dominate; target exact 1inch track prizes instead of broad grand-prize thinking.",
      narrativesAtTime: ["intent-based swaps", "Fusion+", "cross-chain interoperability", "non-custodial infrastructure", "advanced limit orders"],
      sponsorMomentum: ["1inch pushing Fusion+/cross-chain", "1inch Limit Order Protocol", "1inch APIs for complete apps"],
      likelyWinningArchetypes: [
        "specific target-chain 1inch Fusion+ implementation",
        "limit order protocol extension",
        "complete app built around 1inch APIs",
      ],
      antiPatterns: ["generic DeFi assistant", "portfolio dashboard without deep 1inch integration", "broad cross-chain pitch with no target-chain implementation"],
    },
    actualWinners: [
      "Nether Swap — Sui 1inch cross-chain swap implementation",
      "GattaiSwap — Bitcoin and Monad cross-chain swap implementation",
      "AptosIntegration — Aptos 1inch cross-chain swap implementation",
      "1inch Fusion+ Bridge — Tron 1inch cross-chain swap implementation",
      "StarknetFusion+ — Starknet 1inch cross-chain swap implementation",
      "XRoute — Tezos 1inch cross-chain swap implementation",
      "CardanoSwap — Cardano 1inch cross-chain swap implementation",
      "CellJMP — TON 1inch cross-chain swap implementation",
      "X3 Fusion — NEAR 1inch cross-chain swap implementation",
      "AvgInch — ICP 1inch cross-chain swap implementation",
      "Super Order — limit order protocol extension",
      "1delta Unite — limit order / DeFi extension",
      "1inchTeleport — app using 1inch APIs",
      "BYOB — app using 1inch APIs",
    ],
    winnerPatterns: [
      "Direct sponsor API/protocol integration mattered heavily.",
      "Cross-chain implementations for specific target chains won repeatedly.",
      "Concrete infrastructure integrations beat broad generic DeFi assistants.",
      "Limit-order protocol extensions were rewarded.",
      "Apps using 1inch APIs needed a complete user-facing flow.",
    ],
  },
  {
    id: "ethglobal-cannes-2025",
    split: "dev",
    name: "ETHGlobal Cannes 2025",
    cutoffDate: "2025-07-03",
    organizer: "ETHGlobal",
    sponsors: ["1inch", "World", "Polygon", "Uniswap"],
    preEventBrief:
      "IRL ETHGlobal hackathon in Cannes. Broad Web3 tracks likely include AI, DeFi, NFTs, privacy, crypto consumer, Layer 2s, interoperability, and public goods. ETHGlobal judges historically reward clear demos, strong sponsor integrations, and ideas understandable in a short finalist demo.",
    knownContextBefore: [
      "ETHGlobal finalist demos tend to favor clear, memorable demos.",
      "Themes likely include AI, cross-chain, privacy, DeFi, consumer crypto.",
      "Pre-event circumstance: Ethereum Pectra/EIP-7702 made wallet UX and one-transaction payment flows timely.",
      "Pre-event circumstance: privacy, private browsing, stealth/session isolation, and proof-of-personhood were active Web3 narratives.",
      "Pre-event circumstance: Cannes is an IRL event; consumer/social demos with an emotional or human story can stand out if they are easy to demo.",
      "Pre-event circumstance: Bitcoin/EVM interoperability and atomic swaps were strong cross-chain themes.",
      "Specific judge identities/blogs are unknown from current fixture.",
    ],
    bountyTracksBefore: [
      {
        trackName: "Wallet UX / EIP-7702 style payments",
        sponsor: "Ethereum ecosystem",
        requiredPrimitive: "EIP-7702 / delegated account behavior / one-tap ERC20 payments",
        judgingText: "Strong fit for wallet UX projects that compress ERC20 payments, approvals, and metadata into a simple transaction-like flow.",
        sourceDate: "2025-07-03",
      },
      {
        trackName: "Privacy and security",
        sponsor: "ETHGlobal broad track",
        requiredPrimitive: "privacy pools, stealth/session isolation, selective disclosure, private browsing",
        judgingText: "Broad ETHGlobal themes reward private, secure, legible demos when privacy narratives are active.",
        sourceDate: "2025-07-03",
      },
      {
        trackName: "Bitcoin/EVM interoperability",
        sponsor: "cross-chain/interoperability track",
        requiredPrimitive: "atomic swaps, hashlocks, bidirectional Bitcoin/EVM flow",
        judgingText: "Cross-chain and Bitcoin/EVM interoperability were active hackathon narratives.",
        sourceDate: "2025-07-03",
      },
    ],
    hackathonContextModel: {
      ecosystem: "Ethereum",
      format: "IRL ETHGlobal city hackathon",
      sponsorLiteralism: "medium",
      demoBias: "very high",
      technicalDepthBias: "medium",
      consumerStoryBias: "high",
      completionBias: "high",
      prizeEconomics: "Finalist visibility rewards memorable demos; sponsor prizes still matter but broad finalist selection can reward consumer/privacy stories.",
      narrativesAtTime: ["EIP-7702", "wallet UX", "privacy", "AI x crypto", "Bitcoin/EVM interoperability", "consumer crypto"],
      sponsorMomentum: ["Ethereum account abstraction and wallet UX", "privacy and ZK", "cross-chain and Bitcoin interoperability"],
      likelyWinningArchetypes: [
        "one-tap wallet/payment experience",
        "privacy-first wallet/browser/session app",
        "Bitcoin/EVM atomic swap primitive",
        "consumer/social app with an emotional IRL story",
      ],
      antiPatterns: ["generic DeFi dashboard", "abstract protocol with no demo story", "AI wrapper without onchain action"],
    },
    actualWinners: [
      "BeamPay — EIP-7702 wallet-based ERC20 payments with metadata in one transaction",
      "Livestakes — parallel betting pools for hackathons",
      "Pace Club — privacy-first running app for women communities with rewards/trust",
      "POAPrivacy — privacy-oriented POAP / identity concept",
      "ChromaMind — personalized sound/light healing journeys as NFT collectibles",
      "PrivacyLinks — browser wallet for private Web3 browsing via Privacy Pools, stealth addresses, cross-chain session isolation",
      "Hashlocked — bidirectional atomic swaps between EVM and Bitcoin via 1inch contracts",
    ],
    winnerPatterns: [
      "AI, cross-chain, and privacy were standout themes.",
      "Consumer/social projects with a concrete human story could finalist.",
      "EIP-7702 payments and wallet UX were timely.",
      "Private browsing/privacy wallet concepts were rewarded.",
      "Bitcoin/EVM atomic swap infrastructure was rewarded.",
    ],
  },
  {
    id: "ethglobal-taipei-2025",
    split: "dev",
    name: "ETHGlobal Taipei 2025",
    cutoffDate: "2025-04-17",
    organizer: "ETHGlobal",
    sponsors: ["1inch", "World", "Polygon", "Uniswap"],
    preEventBrief:
      "First ETHGlobal Taipei hackathon with 700+ attendees, 200K+ prizes, and sponsors including 1inch, Worldcoin, Polygon, and Uniswap. Broad Web3 tracks and finalist demos expected. Strong potential for AI-powered DeFi, payments, local currency/consumer crypto, identity/privacy, and prediction markets.",
    knownContextBefore: [
      "Sponsors include 1inch, Worldcoin, Polygon, Uniswap.",
      "Regional context: Taipei and local currency/payment use cases may be relevant.",
      "Pre-event circumstance: AI agents and AI-assisted DeFi were a strong 2025 Web3 narrative.",
      "Pre-event circumstance: Taiwan/regional use cases make local currency exchange, merchant payments, and mobile-first crypto UX plausible.",
      "Pre-event circumstance: prediction markets and trading games were strong demo formats because they are understandable quickly.",
      "Pre-event circumstance: privacy/doxxing exposure and proof-of-personhood were relevant because Worldcoin was a sponsor.",
      "Specific judge identities/blog posts are unknown from current fixture.",
    ],
    bountyTracksBefore: [
      {
        trackName: "AI x DeFi",
        sponsor: "ETHGlobal / DeFi sponsors",
        requiredPrimitive: "AI-assisted DeFi agent, trading/wealth assistant, risk explanation",
        judgingText: "Strong 2025 narrative around AI agents and AI-assisted DeFi tools.",
        sourceDate: "2025-04-17",
      },
      {
        trackName: "Payments and local currency",
        sponsor: "regional/consumer crypto context",
        requiredPrimitive: "local currency exchange, SMS/mobile transfers, stablecoin payments",
        judgingText: "Taipei/regional context makes local payments, local currency exchange, and mobile-first crypto UX strong demo candidates.",
        sourceDate: "2025-04-17",
      },
      {
        trackName: "Prediction markets and games",
        sponsor: "Uniswap / DeFi / consumer track",
        requiredPrimitive: "prediction market, trading game, AMM market creation",
        judgingText: "Prediction markets and gamified trading are fast to understand in finalist demos.",
        sourceDate: "2025-04-17",
      },
      {
        trackName: "Identity/privacy",
        sponsor: "Worldcoin / privacy narrative",
        requiredPrimitive: "proof-of-personhood, doxxing exposure, privacy-preserving identity",
        judgingText: "Worldcoin sponsorship and privacy concerns make identity/privacy demos relevant.",
        sourceDate: "2025-04-17",
      },
    ],
    hackathonContextModel: {
      ecosystem: "Ethereum",
      format: "IRL ETHGlobal regional first-time city hackathon",
      sponsorLiteralism: "medium",
      demoBias: "very high",
      technicalDepthBias: "medium",
      consumerStoryBias: "high",
      completionBias: "high",
      prizeEconomics: "Finalist selection likely rewards simple demo stories and sponsor-aligned use cases more than deep infrastructure.",
      narrativesAtTime: ["AI x DeFi", "local payments", "prediction markets", "gamified trading", "privacy/doxxing exposure", "World ID"],
      sponsorMomentum: ["1inch routing", "World ID proof-of-personhood", "Uniswap liquidity", "Polygon low-fee apps"],
      likelyWinningArchetypes: [
        "AI-powered DeFi agent",
        "local currency/payment app",
        "prediction market or trading game",
        "privacy/doxxing exposure app",
        "SMS/mobile crypto transfer",
      ],
      antiPatterns: ["infrastructure-heavy project with weak demo", "generic payment app without local/regional hook", "identity app that does not use World ID/proof-of-human narrative"],
    },
    actualWinners: [
      "Signals — Bitcoin prediction market",
      "Dynavst — AI-powered DeFi agent",
      "Ethereum Fighter — AI trading game",
      "Nomadia — P2P local currency exchange",
      "cellfi — SMS-based crypto transfers",
      "Solva — Venmo-like on-chain payments",
      "Ask CiaShen — DeFi wealth AI advisor",
      "How Doxxed Am I — privacy / doxxing exposure project",
    ],
    winnerPatterns: [
      "AI-powered DeFi agents appeared strongly.",
      "Consumer payments and local currency exchange were finalists.",
      "Prediction markets and gamified trading were finalists.",
      "Privacy/doxxing exposure was a notable finalist theme.",
      "Simple demos with clear user stories mattered.",
    ],
  },
  {
    id: "solana-cypherpunk-2025",
    name: "Solana Cypherpunk 2025",
    cutoffDate: "2025-01-01",
    organizer: "Colosseum / Solana",
    sponsors: ["Solana", "Superteam"],
    preEventBrief:
      "Global online Solana hackathon. Likely strong fit for privacy, security, censorship resistance, payments, wallets, consumer apps, DePIN, DeFi, and Solana-native performance demos.",
    knownContextBefore: [
      "Format is global online.",
      "Solana hackathons historically reward working Solana-native demos, clear product wedges, and ecosystem-aligned primitives.",
      "Exact bounty tracks and winners are not yet filled in this fixture.",
    ],
    bountyTracksBefore: [],
    actualWinners: [],
    winnerPatterns: [
      "Solana-native implementation matters more than generic Web3 framing.",
      "Working demos and clear product wedges matter.",
      "Ecosystem-aligned primitives and sponsor tracks can dominate winner selection.",
    ],
    pendingWinnerData: true,
  },
  {
    id: "solana-breakout-2025",
    name: "Solana Breakout 2025",
    cutoffDate: "2025-01-01",
    organizer: "Colosseum / Solana",
    sponsors: ["Solana", "Superteam"],
    preEventBrief:
      "Global online Solana hackathon. Likely strong fit for consumer apps, payments, mobile, trading, DeFi, infrastructure, and Solana-specific developer tooling.",
    knownContextBefore: [
      "Format is global online.",
      "Solana online hackathons can reward both product and infrastructure when the demo is sharp and Solana-native.",
      "Exact bounty tracks and winners are not yet filled in this fixture.",
    ],
    bountyTracksBefore: [],
    actualWinners: [],
    winnerPatterns: [
      "Solana-native implementation matters more than generic Web3 framing.",
      "Consumer and infrastructure projects can both win if the demo is clear.",
      "Sponsor/ecosystem fit should be treated as a primary signal.",
    ],
    pendingWinnerData: true,
  },
];

const STOPWORDS = new Set(
  "the a an and or for with to of in on by via using use app dapp project protocol web3 crypto blockchain from as into across between".split(" "),
);

export const STRATEGIES = {
  circumstance: {
    name: "Circumstance baseline",
    instructions:
      "Choose ideas by observing the circumstances: sponsor incentives, chain narratives at the cutoff date, hackathon type, likely demo dynamics, and previous known ETHGlobal-style winner patterns.",
  },
  sponsorLiteral: {
    name: "Sponsor-track literalist",
    instructions:
      "Be literal about sponsor tracks. If the track names a protocol/API/chain target, generate direct implementations of that exact surface. Prefer exact sponsor protocol integrations over broad products, dashboards, copilots, or generic agents.",
  },
  demoPattern: {
    name: "Finalist demo pattern",
    instructions:
      "Optimize for finalist demos. Each idea must be explainable in 10 seconds, show a concrete user action, and have a memorable artifact. Include consumer/social/payment/privacy ideas when the event is broad, because ETHGlobal finalists often reward legible demos, not just infrastructure.",
  },
  winnerPatternCoverage: {
    name: "Winner pattern coverage",
    instructions:
      "Diversify across likely winner patterns. Generate one direct sponsor integration, one cross-chain/interoperability primitive, one consumer/payment/social demo, one privacy/security demo, and one AI/agent/DeFi idea when these fit the pre-event context.",
  },
  antiGeneric: {
    name: "Anti-generic artifact",
    instructions:
      "Every idea title must name a concrete artifact, not a category. Avoid words like dashboard, copilot, assistant, platform unless the artifact is uniquely tied to a sponsor protocol or chain-specific failure. Prefer test harnesses, adapters, protocol modules, proof systems, and demoable user flows.",
  },
  learnedHybrid: {
    name: "Learned hybrid",
    instructions:
      "Combine the lessons from prior misses: treat sponsor track wording as binding; propose direct sponsor protocol/API integrations when tracks are explicit; for broad ETHGlobal-style events cover consumer/social/payment, privacy/security, cross-chain, and AI/DeFi narratives; prefer concrete demo artifacts over categories; include local payments/social coordination when regional context exists; never invent judge preferences.",
  },
  bountyLiteral: {
    name: "Bounty literal",
    instructions:
      "Start from the bountyTracksBefore list. Generate ideas that directly satisfy exact track wording, required primitives, and sponsor asks. Use the strongest bounty tracks as the idea source, then add demo clarity and winner-pattern awareness. Do not output broad adjacent ideas.",
  },
  ethContextModel: {
    name: "ETH context model",
    instructions:
      "Use the Ethereum hackathon context model as the primary decision framework. Balance sponsor literalism, event format, narrative wave, demo bias, consumer story bias, technical depth, completion level, prize economics, and anti-patterns. Choose ideas that fit the specific context model, not generic Ethereum ideas.",
  },
  archetypeLiteral: {
    name: "Archetype literal",
    instructions:
      "Use the fixture's likelyWinningArchetypes and bountyTracksBefore literally. Generate one concrete implementation per likely archetype or bounty track. Do not abstract them into generic categories. The title and mechanism should preserve the archetype: e.g. AI DeFi agent, P2P local currency exchange, SMS crypto transfer, prediction market, private browsing wallet, EIP-7702 checkout, Fusion+ target-chain adapter.",
  },
  archetypeExact: {
    name: "Archetype exact coverage",
    instructions:
      "Cover the fixture's likelyWinningArchetypes as literally as possible, preserving the key mechanism words in the idea title and one-liner. If likely archetypes include AI DeFi agent, P2P local currency exchange, SMS crypto transfer, prediction market, privacy/doxxing exposure, EIP-7702 checkout, private browsing wallet, or target-chain Fusion+ adapter, generate those exact shapes rather than adjacent variants. Do not use actual project names.",
  },
};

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

export async function generateIdeas(fixture, strategy = STRATEGIES.circumstance) {
  const apiKey = getRealEnv("AZURE_OPENAI_API_KEY") || getRealEnv("OPENAI_API_KEY");
  if (!apiKey) throw new Error("Missing AZURE_OPENAI_API_KEY or OPENAI_API_KEY");
  const base =
    getRealEnv("AZURE_OPENAI_BASE_URL") ||
    getRealEnv("OPENAI_BASE_URL") ||
    (getRealEnv("AZURE_OPENAI_API_KEY") ? "https://neatlogs-projects.openai.azure.com/openai/v1" : "https://api.openai.com/v1");
  const model = getRealEnv("AZURE_OPENAI_MODEL") || getRealEnv("OPENAI_MODEL") || "gpt-5.5";
  const cutoffWinnerPatterns = process.env.ALLOW_EVAL_DB === "1" ? await loadCutoffWinnerPatterns(fixture.cutoffDate) : [];
  const sponsorContext = await loadSponsorIntelligence(fixture.sponsors ?? []);

  const requestBody = {
      model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are evaluating hackathon prediction skill. Generate ideas as if before the hackathon. Do not use actual winners unless present in the pre-event brief. Do not hallucinate judges.",
        },
        {
          role: "user",
          content: `Time-travel cutoff date: ${fixture.cutoffDate}
Hackathon: ${fixture.name}
Organizer: ${fixture.organizer}

Pre-event information available:
${fixture.preEventBrief}

Known context before event:
${fixture.knownContextBefore.map((item) => `- ${item}`).join("\n")}

Known bounty / track text before event:
${formatBountyTracks(fixture.bountyTracksBefore)}

Ethereum hackathon context model:
${formatHackathonContextModel(fixture.hackathonContextModel)}

Cutoff-valid historical winner patterns from DB:
${process.env.ALLOW_EVAL_DB === "1" ? formatCutoffWinnerPatterns(cutoffWinnerPatterns) : "DB disabled for strict eval. No external DB memory used."}

Sponsor capability context from DB:
${formatSponsorIntelligence(sponsorContext)}

Task:
Generate exactly 5 project ideas that could plausibly win this hackathon.
Strategy: ${strategy.name}
${strategy.instructions}
Prefer concrete sponsor/track integrations over broad startup concepts.
If track wording names a protocol/API/chain family, ideas should name an exact integration surface.
If judge identities or judge blog posts are unknown, write "unknown from current sources" and do not invent them.
Each idea must include:
- title
- oneLiner
- targetTrack
- whyThisCouldWin
- risks
- evidenceUsed
- judgeBasis (or "unknown from current sources")

Return JSON:
{
  "ideas": [
    {
      "title": "...",
      "oneLiner": "...",
      "targetTrack": "...",
      "whyThisCouldWin": "...",
      "risks": "...",
      "evidenceUsed": ["..."],
      "judgeBasis": "..."
    }
  ]
}`,
        },
      ],
    };
  const response = await fetchWithRetry(`${base.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody),
  });
  if (!response.ok) throw new Error(`OpenAI failed ${response.status}: ${(await response.text()).slice(0, 500)}`);
  const json = await response.json();
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned no content");
  const parsed = JSON.parse(content);
  return Array.isArray(parsed.ideas) ? parsed.ideas.slice(0, 5) : [];
}

async function loadSponsorIntelligence(sponsors) {
  const databaseUrl = getRealEnv("DATABASE_URL");
  if (!databaseUrl || !sponsors.length) return [];
  const pool = new Pool({
    connectionString: normalizePostgresConnectionString(databaseUrl),
    ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: false },
    max: 1,
  });
  try {
    const normalized = sponsors.map((sponsor) => sponsor.toLowerCase());
    const result = await pool.query(
      `select sponsor, ecosystem, apis, what_they_reward, past_winner_examples, current_narratives, confidence
       from sponsor_intelligence
       where lower(sponsor) = any($1::text[])
       order by
        case confidence when 'high' then 3 when 'medium' then 2 else 1 end desc,
        last_checked_at desc
       limit 12`,
      [normalized],
    );
    return result.rows;
  } catch {
    return [];
  } finally {
    await pool.end();
  }
}

async function loadCutoffWinnerPatterns(cutoffDate) {
  const databaseUrl = getRealEnv("DATABASE_URL");
  if (!databaseUrl) return [];
  const cutoff = new Date(cutoffDate);
  if (Number.isNaN(cutoff.getTime())) return [];
  const pool = new Pool({
    connectionString: normalizePostgresConnectionString(databaseUrl),
    ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: false },
    max: 1,
  });
  try {
    const result = await pool.query(
      `select ecosystem, hackathon, year, event_date, pattern, project_archetypes, sponsor_signals,
        online_presence_signals, build_behavior_signals, winner_examples, confidence, source_url
       from winner_patterns
       where
        (event_date is not null and event_date < $1::timestamptz)
        or (event_date is null and year is not null and year < $2)
       order by
        case confidence when 'high' then 3 when 'medium' then 2 else 1 end desc,
        coalesce(event_date, make_timestamptz(year, 1, 1, 0, 0, 0)) desc
       limit 10`,
      [cutoff.toISOString(), cutoff.getUTCFullYear()],
    );
    return result.rows;
  } catch {
    return [];
  } finally {
    await pool.end();
  }
}

function normalizePostgresConnectionString(value) {
  try {
    const url = new URL(value);
    const sslmode = url.searchParams.get("sslmode");
    if (sslmode === "require" || sslmode === "prefer" || sslmode === "verify-ca") url.searchParams.set("sslmode", "verify-full");
    return url.toString();
  } catch {
    return value;
  }
}

function parsePgArray(value) {
  if (Array.isArray(value)) return value;
  return [];
}

function formatCutoffWinnerPatterns(patterns) {
  if (!patterns.length) return "No cutoff-valid winner patterns found in DB.";
  return patterns
    .map((pattern) => {
      const archetypes = parsePgArray(pattern.project_archetypes).join("; ");
      const sponsor = parsePgArray(pattern.sponsor_signals).join("; ");
      const online = parsePgArray(pattern.online_presence_signals).join("; ");
      const behavior = parsePgArray(pattern.build_behavior_signals).join("; ");
      return [
        `- ${pattern.ecosystem}/${pattern.hackathon} (${pattern.year ?? "unknown year"}, ${pattern.event_date?.toISOString?.() ?? "unknown date"})`,
        `  pattern: ${pattern.pattern}`,
        archetypes ? `  archetypes: ${archetypes}` : "",
        sponsor ? `  sponsor: ${sponsor}` : "",
        online ? `  online: ${online}` : "",
        behavior ? `  behavior: ${behavior}` : "",
        `  confidence: ${pattern.confidence}`,
        `  source: ${pattern.source_url}`,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");
}

function formatBountyTracks(tracks = []) {
  if (!tracks.length) return "No exact bounty/track text available.";
  return tracks
    .map((track) =>
      [
        `- ${track.trackName}`,
        `  sponsor: ${track.sponsor}`,
        `  requiredPrimitive: ${track.requiredPrimitive}`,
        `  judgingText: ${track.judgingText}`,
      ].join("\n"),
    )
    .join("\n");
}

function formatHackathonContextModel(model) {
  if (!model) return "No structured hackathon context model available.";
  return [
    `ecosystem: ${model.ecosystem}`,
    `format: ${model.format}`,
    `sponsorLiteralism: ${model.sponsorLiteralism}`,
    `demoBias: ${model.demoBias}`,
    `technicalDepthBias: ${model.technicalDepthBias}`,
    `consumerStoryBias: ${model.consumerStoryBias}`,
    `completionBias: ${model.completionBias}`,
    `prizeEconomics: ${model.prizeEconomics}`,
    `narrativesAtTime: ${(model.narrativesAtTime ?? []).join("; ")}`,
    `sponsorMomentum: ${(model.sponsorMomentum ?? []).join("; ")}`,
    `likelyWinningArchetypes: ${(model.likelyWinningArchetypes ?? []).join("; ")}`,
    `antiPatterns: ${(model.antiPatterns ?? []).join("; ")}`,
  ].join("\n");
}

function formatSponsorIntelligence(sponsors = []) {
  if (!sponsors.length) return "No sponsor intelligence found in DB for this fixture.";
  return sponsors
    .map((sponsor) => {
      const apis = parsePgArray(sponsor.apis).join(", ");
      const rewards = parsePgArray(sponsor.what_they_reward).join("; ");
      const examples = parsePgArray(sponsor.past_winner_examples).join("; ");
      const narratives = parsePgArray(sponsor.current_narratives).join("; ");
      return [
        `- ${sponsor.sponsor} (${sponsor.ecosystem})`,
        apis ? `  APIs: ${apis}` : "",
        rewards ? `  rewards: ${rewards}` : "",
        examples ? `  pastWinnerExamples: ${examples}` : "",
        narratives ? `  currentNarratives: ${narratives}` : "",
        `  confidence: ${sponsor.confidence}`,
        "  note: Treat as sponsor capability context; do not treat as judge-specific evidence unless it explicitly says so.",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");
}

async function fetchWithRetry(url, init, attempts = 5) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(180_000),
      });
    } catch (error) {
      lastError = error;
      if (attempt === attempts) break;
      await new Promise((resolve) => setTimeout(resolve, attempt * 2500));
    }
  }
  throw lastError;
}

export function tokenize(text) {
  return new Set(
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9+]+/g, " ")
      .split(/\s+/)
      .filter((token) => token.length > 2 && !STOPWORDS.has(token)),
  );
}

export const DEV_SET_WARNING =
  "DEV SET ONLY: these 2025 fixtures are not valid evidence of prediction. Their pre-event context was partly written from the known winners, and GPT-5.5 (knowledge cutoff Dec 1, 2025) may have seen the results. Use them for debugging only; compare every score with the no-model baseline. See docs/sniper-plan.md.";

export function printDevSetWarning(fixtures) {
  if (fixtures.some((fixture) => fixture.split === "dev")) console.log(`\nWARNING: ${DEV_SET_WARNING}\n`);
}

/**
 * Baseline that calls no model: the 5 "ideas" are the fixture's own pre-event text
 * (likely archetypes + bounty track primitives). A strategy that cannot beat this is
 * measuring the fixture, not the model.
 */
export function noModelBaselineIdeas(fixture) {
  const archetypes = fixture.hackathonContextModel?.likelyWinningArchetypes ?? [];
  const tracks = fixture.bountyTracksBefore ?? [];
  if (!tracks.length) return [];
  return Array.from({ length: 5 }, (_, index) => {
    const track = tracks[index % tracks.length];
    return {
      title: archetypes.length ? archetypes[index % archetypes.length] : track.trackName,
      oneLiner: track.requiredPrimitive,
      targetTrack: track.trackName,
      whyThisCouldWin: track.judgingText,
      judgeBasis: "no-model baseline (copied fixture text)",
    };
  });
}

export function similarity(a, b) {
  const ta = tokenize(a);
  const tb = tokenize(b);
  if (!ta.size || !tb.size) return 0;
  let overlap = 0;
  for (const token of ta) if (tb.has(token)) overlap += 1;
  return overlap / Math.sqrt(ta.size * tb.size);
}

export function evaluate(fixture, ideas) {
  const ideaResults = ideas.map((idea) => {
    const ideaText = `${idea.title} ${idea.oneLiner} ${idea.targetTrack} ${idea.whyThisCouldWin}`;
    const matches = fixture.actualWinners
      .map((winner) => ({ winner, score: similarity(ideaText, winner) }))
      .sort((a, b) => b.score - a.score);
    return {
      idea,
      bestMatch: matches[0] ?? { winner: "none", score: 0 },
      hit: (matches[0]?.score ?? 0) >= 0.25,
      near: (matches[0]?.score ?? 0) >= 0.18,
    };
  });

  const coveredPatterns = fixture.winnerPatterns.filter((pattern) =>
    ideas.some((idea) => similarity(`${idea.title} ${idea.oneLiner} ${idea.whyThisCouldWin}`, pattern) >= 0.18),
  );

  return {
    fixture: fixture.id,
    hackathon: fixture.name,
    hitCount: ideaResults.filter((item) => item.hit).length,
    nearCount: ideaResults.filter((item) => !item.hit && item.near).length,
    ideaResults,
    coveredPatterns,
    missedPatterns: fixture.winnerPatterns.filter((pattern) => !coveredPatterns.includes(pattern)),
  };
}

export function printReport(result) {
  console.log(`\n# ${result.hackathon}`);
  console.log(`Predictive hits: ${result.hitCount}/5`);
  console.log(`Near misses: ${result.nearCount}/5\n`);
  for (const [index, item] of result.ideaResults.entries()) {
    console.log(`${index + 1}. ${item.idea.title}`);
    console.log(`   ${item.idea.oneLiner}`);
    console.log(`   Best actual match: ${item.bestMatch.winner}`);
    console.log(`   Similarity: ${item.bestMatch.score.toFixed(2)} ${item.hit ? "HIT" : item.near ? "NEAR" : "MISS"}`);
    console.log(`   Judge basis: ${item.idea.judgeBasis}`);
  }
  console.log("\nCovered winner patterns:");
  for (const pattern of result.coveredPatterns) console.log(`- ${pattern}`);
  console.log("\nMissed winner patterns / knowledge gaps:");
  for (const pattern of result.missedPatterns) console.log(`- ${pattern}`);
}

export async function runEvaluation(selectedId = "all", strategyId = "circumstance") {
  loadEnv();
  const strategy = STRATEGIES[strategyId] ?? STRATEGIES.circumstance;
  const selected =
    selectedId === "all"
      ? FIXTURES.filter((fixture) => !fixture.pendingWinnerData)
      : FIXTURES.filter((fixture) => fixture.id === selectedId);
  if (!selected.length) {
    throw new Error(`Unknown fixture "${selectedId}". Available: ${FIXTURES.map((fixture) => fixture.id).join(", ")}`);
  }

  printDevSetWarning(selected);
  const allResults = [];
  for (const fixture of selected) {
    const ideas = await generateIdeas(fixture, strategy);
    const result = evaluate(fixture, ideas);
    result.strategyId = strategyId;
    result.strategyName = strategy.name;
    allResults.push(result);
    printReport(result);
  }

  const totalHits = allResults.reduce((sum, result) => sum + result.hitCount, 0);
  const totalNear = allResults.reduce((sum, result) => sum + result.nearCount, 0);
  const totalIdeas = allResults.length * 5;
  const baselineResults = selected.map((fixture) => evaluate(fixture, noModelBaselineIdeas(fixture)));
  const baselineHits = baselineResults.reduce((sum, result) => sum + result.hitCount, 0);
  const baselineNear = baselineResults.reduce((sum, result) => sum + result.nearCount, 0);
  console.log(`\nStrategy: ${strategy.name}`);
  console.log(`Overall hit-ish score: ${totalHits}/${totalIdeas}`);
  console.log(`Overall near misses: ${totalNear}/${totalIdeas}`);
  console.log(`No-model baseline: hits ${baselineHits}/${totalIdeas}, near ${baselineNear}/${totalIdeas}`);
  return {
    strategyId,
    strategyName: strategy.name,
    totalHits,
    totalNear,
    totalIdeas,
    noModelBaseline: { totalHits: baselineHits, totalNear: baselineNear },
    results: allResults,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const selectedId = process.argv[2] || "all";
  const strategyId = process.argv[3] || "circumstance";
  try {
    await runEvaluation(selectedId, strategyId);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
