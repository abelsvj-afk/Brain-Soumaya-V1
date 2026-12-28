import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import { Agent } from "node:https";

export interface ResolvedPushEndpoint {
  hostname: string;
  address: string;
  family: 4 | 6;
}

export type PushDnsResolver = (
  hostname: string,
) => Promise<Array<{ address: string; family: number }>>;

const IPV4_NON_PUBLIC: Array<[string, number]> = [
  ["0.0.0.0", 8],       // this network / unspecified
  ["10.0.0.0", 8],      // RFC 1918
  ["100.64.0.0", 10],   // carrier-grade NAT
  ["127.0.0.0", 8],     // loopback
  ["169.254.0.0", 16],  // link-local / cloud metadata
  ["172.16.0.0", 12],   // RFC 1918
  ["192.0.0.0", 24],    // IETF protocol assignments
  ["192.0.2.0", 24],    // documentation
  ["192.88.99.0", 24],  // deprecated 6to4 relay
  ["192.168.0.0", 16],  // RFC 1918
  ["198.18.0.0", 15],   // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24],  // documentation
  ["224.0.0.0", 4],     // multicast
  ["240.0.0.0", 4],     // reserved / broadcast
];

function ipv4Number(address: string): number | null {
  const parts = address.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    value = (value * 256) + octet;
  }
  return value >>> 0;
}

function ipv4InCidr(address: string, network: string, prefix: number): boolean {
  const value = ipv4Number(address);
  const base = ipv4Number(network);
  if (value === null || base === null) return false;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return ((value & mask) >>> 0) === ((base & mask) >>> 0);
}

function ipv6Number(address: string): bigint | null {
  let value = address.toLowerCase().split("%")[0] ?? "";
  if (value.includes(".")) {
    const splitAt = value.lastIndexOf(":");
    if (splitAt < 0) return null;
    const v4 = ipv4Number(value.slice(splitAt + 1));
    if (v4 === null) return null;
    const high = ((v4 >>> 16) & 0xffff).toString(16);
    const low = (v4 & 0xffff).toString(16);
    value = value.slice(0, splitAt + 1) + high + ":" + low;
  }

  const halves = value.split("::");
  if (halves.length > 2) return null;
  let parts: string[];
  if (halves.length === 2) {
    const left = halves[0] ? halves[0]!.split(":") : [];
    const right = halves[1] ? halves[1]!.split(":") : [];
    const missing = 8 - left.length - right.length;
    if (missing < 1) return null;
    parts = [...left, ...Array(missing).fill("0"), ...right];
  } else {
    parts = value.split(":");
  }
  if (parts.length !== 8) return null;

  let result = 0n;
  for (const part of parts) {
    if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
    result = (result << 16n) | BigInt(Number.parseInt(part, 16));
  }
  return result;
}

function ipv6InCidr(value: bigint, network: bigint, prefix: number): boolean {
  const shift = BigInt(128 - prefix);
  return (value >> shift) === (network >> shift);
}

/** True only for globally routable unicast IPv4/IPv6 addresses. */
export function isPublicIpAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) {
    return !IPV4_NON_PUBLIC.some(([network, prefix]) => ipv4InCidr(address, network, prefix));
  }
  if (family !== 6) return false;

  const value = ipv6Number(address);
  if (value === null) return false;
  // Permit only global-unicast 2000::/3. This excludes unspecified,
  // loopback, IPv4-mapped, ULA, link-local, multicast, NAT64 and other
  // non-global IPv6 ranges by default.
  if (!ipv6InCidr(value, 0x20000000000000000000000000000000n, 3)) return false;
  // IETF protocol assignments (including documentation, benchmarking and
  // Teredo) and the deprecated 6to4 transition range are not push targets.
  if (ipv6InCidr(value, 0x20010000000000000000000000000000n, 23)) return false;
  if (ipv6InCidr(value, 0x20010db8000000000000000000000000n, 32)) return false; // documentation
  if (ipv6InCidr(value, 0x20020000000000000000000000000000n, 16)) return false;
  if (ipv6InCidr(value, 0x3fff0000000000000000000000000000n, 20)) return false; // documentation
  return true;
}

function normalizedHostname(hostname: string): string {
  return hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
}

/** Synchronous URL policy shared by the subscribe route and repository. */
export function validatePushEndpointUrl(endpoint: string): URL {
  if (endpoint.length === 0 || endpoint.length > 2048 || endpoint !== endpoint.trim()) {
    throw new Error("Push endpoint must be a trimmed URL no longer than 2048 characters");
  }
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error("Push endpoint must be a valid URL");
  }

  if (url.protocol !== "https:") throw new Error("Push endpoint must use HTTPS");
  if (url.username || url.password) throw new Error("Push endpoint must not contain credentials");
  if (url.hash) throw new Error("Push endpoint must not contain a fragment");
  if (url.port && url.port !== "443") throw new Error("Push endpoint must use port 443");

  const hostname = normalizedHostname(url.hostname);
  if (!hostname || isIP(hostname) !== 0) {
    throw new Error("Push endpoint must use a public DNS hostname, not an IP literal");
  }
  if (
    !hostname.includes(".") ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".lan") ||
    hostname.endsWith(".home") ||
    hostname.endsWith(".test") ||
    hostname.endsWith(".invalid") ||
    hostname.endsWith(".example") ||
    hostname.endsWith(".onion") ||
    hostname.endsWith(".arpa")
  ) {
    throw new Error("Push endpoint hostname must be publicly routable");
  }
  return url;
}

const defaultResolver: PushDnsResolver = async (hostname) =>
  dnsLookup(hostname, { all: true, verbatim: true });

/**
 * Resolve once, reject the whole hostname if ANY answer is non-public, and
 * return one vetted address for a pinned HTTPS agent. Pinning closes the
 * DNS-rebinding window between validation and connect.
 */
export async function resolvePublicPushEndpoint(
  endpoint: string,
  resolver: PushDnsResolver = defaultResolver,
): Promise<ResolvedPushEndpoint> {
  const url = validatePushEndpointUrl(endpoint);
  const hostname = normalizedHostname(url.hostname);
  const records = await resolver(hostname);
  if (records.length === 0) throw new Error("Push endpoint hostname did not resolve");

  for (const record of records) {
    const actualFamily = isIP(record.address);
    if (
      !isPublicIpAddress(record.address) ||
      (record.family !== 4 && record.family !== 6) ||
      actualFamily !== record.family
    ) {
      throw new Error("Push endpoint resolved to a non-public IP address");
    }
  }

  const first = records[0]!;
  return { hostname, address: first.address, family: first.family as 4 | 6 };
}

type PinnedLookupAddress = { address: string; family: number };
type PinnedLookupCallback = (
  error: NodeJS.ErrnoException | null,
  address: string | PinnedLookupAddress[],
  family?: number,
) => void;

/** HTTPS agent whose DNS lookup is pinned to the address already validated. */
export function createPinnedHttpsAgent(resolved: ResolvedPushEndpoint): Agent {
  const lookup = (
    hostname: string,
    options: { all?: boolean },
    callback: PinnedLookupCallback,
  ) => {
    if (normalizedHostname(hostname) !== resolved.hostname) {
      const error = Object.assign(new Error("Push endpoint DNS pin mismatch"), {
        code: "ENOTFOUND",
      }) as NodeJS.ErrnoException;
      callback(error, "", 0);
      return;
    }
    const record = { address: resolved.address, family: resolved.family };
    if (typeof options === "object" && options !== null && "all" in options && options.all) {
      callback(null, [record]);
    } else {
      callback(null, record.address, record.family);
    }
  };

  return new Agent({ lookup, keepAlive: false });
}
