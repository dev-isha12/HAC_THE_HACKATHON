import type { FetchedSource, SourceSeed } from "./types";

const MAX_SOURCE_CHARS = 8_000;

export async function fetchSources(seeds: SourceSeed[]): Promise<FetchedSource[]> {
  const results = await Promise.allSettled(seeds.map(fetchOneSource));
  return results.map((result, index) => {
    if (result.status === "fulfilled") return result.value;
    const seed = seeds[index];
    return {
      ...seed,
      fetchedAt: new Date().toISOString(),
      ok: false,
      text: "",
      error: result.reason instanceof Error ? result.reason.message : "Unknown fetch error",
    } satisfies FetchedSource;
  });
}

async function fetchOneSource(seed: SourceSeed): Promise<FetchedSource> {
  const fetchedAt = new Date().toISOString();
  try {
    const response = await fetch(seed.url, {
      signal: AbortSignal.timeout(12_000),
      headers: {
        "User-Agent": "JudgeSwarmRadar/0.1 (+local research agent)",
        Accept: "text/html,application/xhtml+xml,application/xml,text/plain,application/json;q=0.9,*/*;q=0.8",
      },
    });

    const contentType = response.headers.get("content-type") ?? undefined;
    const raw = await response.text();
    const text = normalizeSourceText(raw, contentType).slice(0, MAX_SOURCE_CHARS);

    return {
      ...seed,
      fetchedAt,
      ok: response.ok,
      status: response.status,
      contentType,
      text,
      error: response.ok ? undefined : `HTTP ${response.status}`,
    };
  } catch (error) {
    return {
      ...seed,
      fetchedAt,
      ok: false,
      text: "",
      error: error instanceof Error ? error.message : "Unknown fetch error",
    };
  }
}

function normalizeSourceText(raw: string, contentType?: string): string {
  if (contentType?.includes("application/json")) {
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      return raw;
    }
  }

  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
