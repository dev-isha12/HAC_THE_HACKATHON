import { refreshBountyTracks } from "@/lib/bounty-track-miner";
import { assertCronAuth } from "@/lib/request-auth";

export async function POST(request: Request) {
  const unauthorized = assertCronAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const result = await refreshBountyTracks();
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown bounty refresh failure";
    return Response.json({ error: message }, { status: 500 });
  }
}
