import { lookup } from "node:dns/promises";
import net from "node:net";

const MAX_REDIRECTS = 5;

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home.arpa"];

const blockList = new net.BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blockList.addSubnet(address, prefix, "ipv4");
}
// Note: IPv4-mapped (::ffff:0:0/96) and NAT64 (64:ff9b::/96) ranges are NOT added here.
// Node's BlockList also applies IPv6 rules to IPv4 checks, so adding ::ffff:0:0/96 would
// block every IPv4 address. Those ranges are handled by checking the embedded IPv4 instead.
for (const [address, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["100::", 64],
  ["2001:db8::", 32],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  blockList.addSubnet(address, prefix, "ipv6");
}

export class BlockedUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlockedUrlError";
  }
}

export function isPublicIpAddress(address: string): boolean {
  const family = net.isIP(address);
  if (family === 4) return !blockList.check(address, "ipv4");
  if (family !== 6) return false;

  const groups = expandIPv6(address);
  if (!groups) return false;
  const embedded = embeddedIPv4(groups);
  if (embedded) return !blockList.check(embedded, "ipv4");
  return !blockList.check(address, "ipv6");
}

/** Expands an IPv6 address (including a trailing dotted IPv4) to 8 numeric groups. */
function expandIPv6(address: string): number[] | null {
  let text = address.toLowerCase().split("%")[0];
  const dotted = text.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    const octets = dotted[1].split(".").map(Number);
    if (octets.some((octet) => octet > 255)) return null;
    text = `${text.slice(0, -dotted[1].length)}${((octets[0] << 8) | octets[1]).toString(16)}:${((octets[2] << 8) | octets[3]).toString(16)}`;
  }

  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;

  const all = [...head, ...Array.from({ length: halves.length === 2 ? missing : 0 }, () => "0"), ...tail];
  const groups = all.map((group) => Number.parseInt(group, 16));
  return groups.length === 8 && groups.every((group) => Number.isInteger(group) && group >= 0 && group <= 0xffff) ? groups : null;
}

/** Returns the IPv4 address embedded in IPv4-mapped (::ffff:a.b.c.d) or NAT64 (64:ff9b::a.b.c.d) addresses. */
function embeddedIPv4(groups: number[]): string | null {
  const isMapped = groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff;
  const isNat64 = groups[0] === 0x64 && groups[1] === 0xff9b && groups.slice(2, 6).every((group) => group === 0);
  if (!isMapped && !isNat64) return null;
  return [groups[6] >> 8, groups[6] & 0xff, groups[7] >> 8, groups[7] & 0xff].join(".");
}

/**
 * Throws BlockedUrlError unless the URL is http(s), has no embedded credentials,
 * and every address its host resolves to is a public internet address.
 */
export async function assertPublicHttpUrl(raw: string | URL): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BlockedUrlError(`Invalid URL: ${String(raw).slice(0, 200)}`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new BlockedUrlError(`Blocked URL scheme ${url.protocol}`);
  }
  if (url.username || url.password) {
    throw new BlockedUrlError("Blocked URL with embedded credentials");
  }

  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || host === "localhost" || BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    throw new BlockedUrlError(`Blocked non-public host ${url.hostname}`);
  }

  let addresses: string[];
  if (net.isIP(host)) {
    addresses = [host];
  } else {
    try {
      addresses = (await lookup(host, { all: true, verbatim: true })).map((entry) => entry.address);
    } catch (error) {
      throw new BlockedUrlError(`Could not resolve ${url.hostname}: ${error instanceof Error ? error.message : "lookup failed"}`);
    }
  }

  if (!addresses.length) throw new BlockedUrlError(`Could not resolve ${url.hostname}`);
  const blocked = addresses.find((address) => !isPublicIpAddress(address));
  if (blocked) throw new BlockedUrlError(`Blocked non-public address ${blocked} for ${url.hostname}`);

  return url;
}

/**
 * fetch() that refuses non-public destinations, including on every redirect hop.
 * Residual risk: DNS can change between the check and the connection (rebinding).
 */
export async function safeFetch(raw: string | URL, init: RequestInit = {}): Promise<Response> {
  let current = await assertPublicHttpUrl(raw);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await fetch(current, { ...init, redirect: "manual" });
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) return response;

    await response.body?.cancel().catch(() => undefined);
    current = await assertPublicHttpUrl(new URL(location, current));
  }

  throw new BlockedUrlError(`Too many redirects (more than ${MAX_REDIRECTS})`);
}
