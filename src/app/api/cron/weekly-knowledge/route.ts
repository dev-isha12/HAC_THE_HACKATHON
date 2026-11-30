import { refreshHackathons } from "@/lib/hackathon-discovery";
import { refreshKnowledge } from "@/lib/knowledge-refresh";
import { refreshProblems } from "@/lib/problem-miner";
import { assertCronAuth } from "@/lib/request-auth";

export async function GET(request: Request) {
  const unauthorized = assertCronAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const [knowledge, hackathons, problems] = await Promise.all([
      refreshKnowledge({ mode: "weekly" }),
      refreshHackathons(),
      refreshProblems(),
    ]);
    return Response.json({ knowledge, hackathons, problems });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown weekly knowledge refresh failure";
    return Response.json({ error: message }, { status: 500 });
  }
}
