import { getKnowledgeStats } from "@/lib/database";

let cached: { expiresAt: number; value: unknown } | null = null;

export async function GET() {
  try {
    if (cached && cached.expiresAt > Date.now()) {
      return Response.json(cached.value, {
        headers: {
          "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
        },
      });
    }
    const stats = await getKnowledgeStats();
    const value = { stats };
    cached = { value, expiresAt: Date.now() + 60_000 };
    return Response.json(
      value,
      {
        headers: {
          "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown knowledge stats failure";
    return Response.json({ error: message, stats: [] }, { status: 500 });
  }
}
