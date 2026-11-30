import { refreshProblems } from "@/lib/problem-miner";
import { assertCronAuth } from "@/lib/request-auth";

export async function POST(request: Request) {
  const unauthorized = assertCronAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const body = (await request.json().catch(() => ({}))) as { chains?: string[] };
    const result = await refreshProblems(Array.isArray(body.chains) ? body.chains : undefined);
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown problem refresh failure";
    return Response.json({ error: message }, { status: 500 });
  }
}
