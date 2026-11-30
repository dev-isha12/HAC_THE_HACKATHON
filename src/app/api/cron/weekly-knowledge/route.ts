import { refreshHackathons } from "@/lib/hackathon-discovery";
import { refreshKnowledge } from "@/lib/knowledge-refresh";
import { assertCronAuth } from "@/lib/request-auth";

export async function GET(request: Request) {
  const unauthorized = assertCronAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const [knowledge, hackathons] = await Promise.all([
      refreshKnowledge({ mode: "weekly" }),
      refreshHackathons(),
    ]);
    return Response.json({ knowledge, hackathons });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown weekly knowledge refresh failure";
    return Response.json({ error: message }, { status: 500 });
  }
}
