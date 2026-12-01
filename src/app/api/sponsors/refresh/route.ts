import { refreshSponsorIntelligence } from "@/lib/sponsor-intelligence-miner";
import { assertCronAuth } from "@/lib/request-auth";

export async function POST(request: Request) {
  const unauthorized = assertCronAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const result = await refreshSponsorIntelligence();
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown sponsor refresh failure";
    return Response.json({ error: message }, { status: 500 });
  }
}
