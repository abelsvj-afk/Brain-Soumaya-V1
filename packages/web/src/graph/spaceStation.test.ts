import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { berthHeight, floorScale, stationBerth, STATION_MIN_PX, STATION_SIZE } from "./spaceStation.js";
import { SUN_RADIUS_MAX } from "./sun.js";

describe("the parked Waystation", () => {
  it("clears the largest sun even in a tiny galaxy, and rises with a big one", () => {
    expect(berthHeight(0) - STATION_SIZE / 2).toBeGreaterThan(SUN_RADIUS_MAX);
    expect(berthHeight(30_000)).toBe(12_000);
  });

  it("is true size up close and never smaller than its floor far away", () => {
    expect(floorScale(STATION_SIZE, 1, STATION_MIN_PX)).toBe(1);
    const perPx = 83; // the whole view of a large galaxy on a phone
    expect((STATION_SIZE * floorScale(STATION_SIZE, perPx, STATION_MIN_PX)) / perPx).toBeCloseTo(STATION_MIN_PX);
  });

  it("tells the booking ring how big it is drawn", () => {
    const station = new THREE.Group();
    station.scale.setScalar(3);
    expect(stationBerth(station, new THREE.Vector3(0, 1300, 0))?.radius).toBe((STATION_SIZE / 2) * 3);
    expect(stationBerth(null, null)).toBeNull();
  });
});
