import { listRecentRuns } from "@/lib/database";

let cached: { expiresAt: number; value: unknown } | null = null;

export async function GET() {
  try {
    if (cached && cached.expiresAt > Date.now()) {
      return Response.json(cached.value, {
        headers: {
          "Cache-Control": "public, max-age=30, stale-while-revalidate=120",
        },
      });
    }
    const runs = await listRecentRuns(8);
    const value = { runs };
    cached = { value, expiresAt: Date.now() + 30_000 };
    return Response.json(
      value,
      {
        headers: {
          "Cache-Control": "public, max-age=30, stale-while-revalidate=120",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown runs lookup failure";
    return Response.json({ error: message, runs: [] }, { status: 500 });
  }
}
