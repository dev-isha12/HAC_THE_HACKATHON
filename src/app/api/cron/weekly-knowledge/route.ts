import { refreshBountyTracks } from "@/lib/bounty-track-miner";
import { refreshHackathons } from "@/lib/hackathon-discovery";
import { refreshKnowledge } from "@/lib/knowledge-refresh";
import { refreshProblems } from "@/lib/problem-miner";
import { refreshSponsorIntelligence } from "@/lib/sponsor-intelligence-miner";
import { refreshWinnerPatterns } from "@/lib/winner-pattern-miner";
import { assertCronAuth } from "@/lib/request-auth";

export async function GET(request: Request) {
  const unauthorized = assertCronAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const [knowledge, hackathons, bounties, problems, sponsors, winners] = await Promise.all([
      refreshKnowledge({ mode: "weekly" }),
      refreshHackathons(),
      refreshBountyTracks(),
      refreshProblems(),
      refreshSponsorIntelligence(),
      refreshWinnerPatterns(),
    ]);
    return Response.json({ knowledge, hackathons, bounties, problems, sponsors, winners });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown weekly knowledge refresh failure";
    return Response.json({ error: message }, { status: 500 });
  }
}
