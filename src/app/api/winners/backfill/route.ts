import { refreshWinnerPatterns } from "@/lib/winner-pattern-miner";
import { assertCronAuth } from "@/lib/request-auth";

export async function POST(request: Request) {
  const unauthorized = assertCronAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const result = await refreshWinnerPatterns({ mode: "backfill" });
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown winner pattern backfill failure";
    return Response.json({ error: message }, { status: 500 });
  }
}
