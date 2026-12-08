import { timingSafeEqual } from "node:crypto";
import { getRealEnv } from "./env";

/** True when running on Vercel (production or preview deployments). */
export function isDeployed(): boolean {
  return process.env.VERCEL === "1";
}

/**
 * Protected mode turns on when the app is deployed or when APP_PASSWORD is set.
 * Local runs with no secrets configured stay open so `pnpm dev` keeps working.
 */
export function isProtectedMode(): boolean {
  return isDeployed() || Boolean(getRealEnv("APP_PASSWORD"));
}

export function safeEqual(actual: string, expected: string): boolean {
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Guards refresh/backfill/cron routes.
 * - CRON_SECRET set: requires `Authorization: Bearer <CRON_SECRET>` (Vercel Cron sends this automatically).
 * - CRON_SECRET missing in protected mode: refuses (fail closed).
 * - CRON_SECRET missing locally with no APP_PASSWORD: allowed, for local development.
 */
export function assertCronAuth(request: Request): Response | null {
  const secret = getRealEnv("CRON_SECRET");
  if (secret) {
    const auth = request.headers.get("authorization") ?? "";
    return safeEqual(auth, `Bearer ${secret}`) ? null : Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (isProtectedMode()) {
    return Response.json(
      { error: "CRON_SECRET is not configured. Refresh and cron routes stay disabled until it is set." },
      { status: 401 },
    );
  }

  return null;
}

/** Checks an `Authorization: Basic ...` header against APP_PASSWORD (any username). */
export function hasValidBasicAuth(header: string | null, password: string): boolean {
  if (!header?.startsWith("Basic ")) return false;
  let decoded: string;
  try {
    decoded = Buffer.from(header.slice(6).trim(), "base64").toString("utf8");
  } catch {
    return false;
  }
  const separator = decoded.indexOf(":");
  if (separator < 0) return false;
  return safeEqual(decoded.slice(separator + 1), password);
}
