import type { FetchedSource, SourceSeed } from "./types";
import { BlockedUrlError, assertPublicHttpUrl, safeFetch } from "./url-safety";

const MAX_SOURCE_CHARS = 8_000;

export function isJinaReaderEnabled(): boolean {
  return process.env.ENABLE_JINA_READER !== "false";
}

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
    await assertPublicHttpUrl(seed.url);
  } catch (error) {
    return {
      ...seed,
      fetchedAt,
      ok: false,
      text: "",
      error: error instanceof Error ? error.message : "Blocked URL",
    };
  }

  try {
    const response = await safeFetch(seed.url, {
      signal: AbortSignal.timeout(12_000),
      headers: {
        "User-Agent": "JudgeSwarmRadar/0.1 (+local research agent)",
        Accept: "text/html,application/xhtml+xml,application/xml,text/plain,application/json;q=0.9,*/*;q=0.8",
      },
    });

    const contentType = response.headers.get("content-type") ?? undefined;
    const raw = await response.text();
    let text = normalizeSourceText(raw, contentType).slice(0, MAX_SOURCE_CHARS);
    let error = response.ok ? undefined : `HTTP ${response.status}`;

    if (shouldTryJinaReader(response.ok, text)) {
      const jinaText = await fetchWithJinaReader(seed.url);
      if (jinaText.length > text.length) {
        text = jinaText.slice(0, MAX_SOURCE_CHARS);
        error = response.ok ? undefined : `Direct fetch failed (${response.status}); read through Jina Reader`;
      }
    }

    return {
      ...seed,
      fetchedAt,
      ok: response.ok,
      status: response.status,
      contentType,
      text,
      error,
    };
  } catch (error) {
    if (error instanceof BlockedUrlError) {
      return { ...seed, fetchedAt, ok: false, text: "", error: error.message };
    }
    const jinaText = await fetchWithJinaReader(seed.url);
    if (jinaText) {
      return {
        ...seed,
        fetchedAt,
        ok: true,
        contentType: "text/markdown; source=jina-reader",
        text: jinaText.slice(0, MAX_SOURCE_CHARS),
        error: "Direct fetch failed; read through Jina Reader",
      };
    }

    return {
      ...seed,
      fetchedAt,
      ok: false,
      text: "",
      error: error instanceof Error ? error.message : "Unknown fetch error",
    };
  }
}

function shouldTryJinaReader(ok: boolean, text: string): boolean {
  return !ok || text.length < 900 || /enable javascript|access denied|just a moment|sign in/i.test(text);
}

async function fetchWithJinaReader(url: string): Promise<string> {
  if (!isJinaReaderEnabled()) return "";
  try {
    const response = await fetch(`https://r.jina.ai/${url}`, {
      signal: AbortSignal.timeout(14_000),
      headers: {
        Accept: "text/plain, text/markdown",
        "User-Agent": "JudgeSwarmRadar/0.2 (+local research agent)",
      },
    });
    if (!response.ok) return "";
    const text = await response.text();
    return normalizeSourceText(text, response.headers.get("content-type") ?? undefined);
  } catch {
    return "";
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
