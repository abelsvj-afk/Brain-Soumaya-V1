import { describe, expect, it } from "vitest";
import {
  createPinnedHttpsAgent,
  isPublicIpAddress,
  resolvePublicPushEndpoint,
  validatePushEndpointUrl,
} from "./endpoint.js";

describe("push endpoint safety", () => {
  it("accepts only public HTTPS hostnames on the standard port", () => {
    expect(validatePushEndpointUrl("https://push.example.com/path").hostname).toBe("push.example.com");
    for (const endpoint of [
      "http://push.example.com/path",
      "https://127.0.0.1/",
      "https://[::1]/",
      "https://localhost/",
      "https://service.internal/",
      "https://service.local/",
      "https://user:pass@push.example.com/",
      "https://push.example.com:8443/",
      "https://push.example.com/path#fragment",
      " https://push.example.com/path",
      `https://push.example.com/${"a".repeat(2048)}`,
    ]) {
      expect(() => validatePushEndpointUrl(endpoint)).toThrow();
    }
  });

  it("blocks private, local, reserved, and documentation IP ranges", () => {
    for (const address of [
      "0.0.0.0",
      "10.0.0.1",
      "100.64.0.1",
      "127.0.0.1",
      "169.254.169.254",
      "172.16.0.1",
      "192.0.0.1",
      "192.0.2.1",
      "192.88.99.1",
      "192.168.1.1",
      "198.18.0.1",
      "198.51.100.1",
      "203.0.113.1",
      "224.0.0.1",
      "240.0.0.1",
      "::",
      "::1",
      "::ffff:127.0.0.1",
      "fc00::1",
      "fe80::1",
      "ff02::1",
      "2001:db8::1",
      "2002::1",
      "3fff::1",
      "64:ff9b::a00:1",
    ]) {
      expect(isPublicIpAddress(address), address).toBe(false);
    }
    expect(isPublicIpAddress("8.8.8.8")).toBe(true);
    expect(isPublicIpAddress("1.1.1.1")).toBe(true);
    expect(isPublicIpAddress("2606:4700:4700::1111")).toBe(true);
    expect(isPublicIpAddress("2001:4860:4860::8888")).toBe(true);
  });

  it("rejects a hostname if any DNS answer is non-public", async () => {
    await expect(
      resolvePublicPushEndpoint("https://push.example.com", async () => [
        { address: "8.8.8.8", family: 4 },
        { address: "10.0.0.8", family: 4 },
      ]),
    ).rejects.toThrow(/non-public/);
  });

  it("returns a vetted address for connection pinning", async () => {
    await expect(
      resolvePublicPushEndpoint("https://push.example.com", async () => [
        { address: "8.8.8.8", family: 4 },
        { address: "1.1.1.1", family: 4 },
      ]),
    ).resolves.toEqual({ hostname: "push.example.com", address: "8.8.8.8", family: 4 });
  });

  it("pins HTTPS DNS lookup to the validated address and hostname", async () => {
    const agent = createPinnedHttpsAgent({
      hostname: "push.example.com",
      address: "8.8.8.8",
      family: 4,
    });
    const lookup = (agent as unknown as {
      options: {
        lookup: (
          hostname: string,
          options: unknown,
          callback: (error: Error | null, address?: unknown, family?: number) => void,
        ) => void;
      };
    }).options.lookup;

    try {
      const records = await new Promise<unknown>((resolve, reject) => {
        lookup("push.example.com", { all: true }, (error, address) => {
          if (error) reject(error);
          else resolve(address);
        });
      });
      expect(records).toEqual([{ address: "8.8.8.8", family: 4 }]);
      await expect(
        new Promise<void>((resolve, reject) => {
          lookup("other.example.com", {}, (error) => {
            if (error) reject(error);
            else resolve();
          });
        }),
      ).rejects.toThrow(/DNS pin mismatch/);
    } finally {
      agent.destroy();
    }
  });
});
