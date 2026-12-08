import { connection } from "next/server";
import { listTopHackathons } from "@/lib/database";

export async function GET() {
  // Without this, a build with no DATABASE_URL prerenders a permanent empty list.
  await connection();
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
