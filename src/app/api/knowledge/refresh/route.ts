import { refreshKnowledge } from "@/lib/knowledge-refresh";
import { assertCronAuth } from "@/lib/request-auth";

export async function POST(request: Request) {
  const unauthorized = assertCronAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      mode?: "weekly" | "backfill";
      chains?: string[];
    };
    const result = await refreshKnowledge({
      mode: body.mode === "backfill" ? "backfill" : "weekly",
      chains: Array.isArray(body.chains) ? body.chains : undefined,
    });
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown knowledge refresh failure";
    return Response.json({ error: message }, { status: 500 });
  }
}
