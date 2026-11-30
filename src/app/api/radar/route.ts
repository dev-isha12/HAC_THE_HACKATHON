import { createMockRadarResult } from "@/lib/mock-radar";
import { runRadar } from "@/lib/pipeline";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as unknown;
    const safeBody = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
    if (safeBody.smokeMode === true) {
      return Response.json(createMockRadarResult(safeBody));
    }
    const result = await runRadar(safeBody);
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown radar failure";
    return Response.json({ error: message }, { status: 500 });
  }
}
