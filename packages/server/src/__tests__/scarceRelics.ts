import { afterAll, beforeAll } from "vitest";
import { RELIC_COPY_LIMITS } from "@brain/shared";

/**
 * Give the Harbor Nail and the Witness their old shared limits for one test file.
 * The game no longer limits either (each is a door's only key), but the scarcity
 * rules still govern other relics, and these two are what those tests are built on.
 */
export function useScarceRelics(): void {
  const limits: Record<string, number> = { "harbor-nail": 7, "witness-without-a-name": 3 };
  const before = new Map<string, number | null>();
  beforeAll(() => {
    for (const [id, limit] of Object.entries(limits)) {
      before.set(id, RELIC_COPY_LIMITS[id]!.limit);
      RELIC_COPY_LIMITS[id]!.limit = limit;
    }
  });
  afterAll(() => {
    for (const [id, limit] of before) RELIC_COPY_LIMITS[id]!.limit = limit;
  });
}
