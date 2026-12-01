import { listTopHackathons } from "@/lib/database";

export async function GET() {
  try {
    const hackathons = await listTopHackathons(12);
    const value = { hackathons };
    return Response.json(
      value,
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown hackathon lookup failure";
    return Response.json({ error: message, hackathons: [] }, { status: 500 });
  }
}
