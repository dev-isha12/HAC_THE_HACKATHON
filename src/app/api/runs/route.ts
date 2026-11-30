import { listRecentRuns } from "@/lib/database";

export async function GET() {
  try {
    const runs = await listRecentRuns(8);
    return Response.json({ runs });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown runs lookup failure";
    return Response.json({ error: message, runs: [] }, { status: 500 });
  }
}
