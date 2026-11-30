import { getKnowledgeStats } from "@/lib/database";

export async function GET() {
  try {
    const stats = await getKnowledgeStats();
    return Response.json({ stats });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown knowledge stats failure";
    return Response.json({ error: message, stats: [] }, { status: 500 });
  }
}
