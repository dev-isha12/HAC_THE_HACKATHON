import { listTopHackathons } from "@/lib/database";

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
    const hackathons = await listTopHackathons(12);
    const value = { hackathons };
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
    const message = error instanceof Error ? error.message : "Unknown hackathon lookup failure";
    return Response.json({ error: message, hackathons: [] }, { status: 500 });
  }
}
