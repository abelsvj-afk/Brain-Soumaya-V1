import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * DATA-10 (pitfall audit, Area 2): completeMaintenanceJob must surface
 * failure as { ok: false } — an HTTP error's body is NOT a result, and a
 * network failure must not read as success either. The ship's caller
 * shows the "Completed" entry only on a resolved ok:true, so a 500, a
 * network drop, and a server No-op must all resolve to ok:false here.
 */

const afetch = vi.fn();
vi.mock("./http.js", () => ({
  API: "/api",
  afetch: (...a: unknown[]) => afetch(...a),
}));
vi.mock("./processing.js", () => ({
  setNodeProcessing: () => {},
}));

import { completeMaintenanceJob } from "./ops.js";

function fakeRes(ok: boolean, status: number, body: unknown): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as Response;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("DATA-10 — completeMaintenanceJob reports what the server actually did", () => {
  it("a committed job resolves ok:true", async () => {
    afetch.mockResolvedValue(fakeRes(true, 200, { ok: true, detail: "done" }));
    expect((await completeMaintenanceJob("patrol", [1])).ok).toBe(true);
  });

  it("a server No-op resolves ok:false", async () => {
    afetch.mockResolvedValue(
      fakeRes(true, 200, { ok: false, detail: "No-op (target unavailable)." }),
    );
    expect((await completeMaintenanceJob("patrol", [1])).ok).toBe(false);
  });

  it("an HTTP 500 resolves ok:false — the error body is not a result", async () => {
    afetch.mockResolvedValue(fakeRes(false, 500, { error: "Job execution failed." }));
    expect((await completeMaintenanceJob("patrol", [1])).ok).toBe(false);
  });

  it("a network failure resolves ok:false instead of rejecting into a swallowed catch", async () => {
    afetch.mockRejectedValue(new Error("network down"));
    expect((await completeMaintenanceJob("patrol", [1])).ok).toBe(false);
  });
});
