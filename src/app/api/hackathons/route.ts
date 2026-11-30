import { listTopHackathons } from "@/lib/database";

export async function GET() {
  try {
    const hackathons = await listTopHackathons(12);
    return Response.json({ hackathons });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown hackathon lookup failure";
    return Response.json({ error: message, hackathons: [] }, { status: 500 });
  }
}
