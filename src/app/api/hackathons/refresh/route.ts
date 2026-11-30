import { refreshHackathons } from "@/lib/hackathon-discovery";
import { assertCronAuth } from "@/lib/request-auth";

export async function POST(request: Request) {
  const unauthorized = assertCronAuth(request);
  if (unauthorized) return unauthorized;

  try {
    const result = await refreshHackathons();
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown hackathon refresh failure";
    return Response.json({ error: message }, { status: 500 });
  }
}
