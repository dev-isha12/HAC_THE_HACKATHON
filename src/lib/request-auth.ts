import { getRealEnv } from "./env";

export function assertCronAuth(request: Request): Response | null {
  const secret = getRealEnv("CRON_SECRET");
  if (!secret) return null;

  const auth = request.headers.get("authorization");
  if (auth === `Bearer ${secret}`) return null;

  return Response.json({ error: "Unauthorized" }, { status: 401 });
}
