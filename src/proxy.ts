import { NextResponse, type NextRequest } from "next/server";
import { getRealEnv } from "./lib/env";
import { hasValidBasicAuth, isDeployed } from "./lib/request-auth";

// These routes check CRON_SECRET themselves (see assertCronAuth), so Vercel Cron can call them.
const CRON_GUARDED_PATH = /^\/api\/(cron\/[^/]+|[a-z-]+\/refresh|winners\/backfill)\/?$/;

/**
 * Basic auth for the whole app when APP_PASSWORD is set.
 * On a deployment without APP_PASSWORD the app refuses requests instead of running open,
 * because /api/radar spends OpenAI/Gemini credits and fetches URLs on the server.
 */
export function proxy(request: NextRequest) {
  const password = getRealEnv("APP_PASSWORD");
  if (!password && !isDeployed()) return NextResponse.next();

  if (CRON_GUARDED_PATH.test(request.nextUrl.pathname)) return NextResponse.next();

  if (!password) {
    return new NextResponse("JudgeSwarm is deployed without APP_PASSWORD. Set APP_PASSWORD to enable access.", {
      status: 503,
    });
  }

  if (hasValidBasicAuth(request.headers.get("authorization"), password)) return NextResponse.next();

  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="JudgeSwarm", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
