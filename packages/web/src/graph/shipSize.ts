/** Her size in the home galaxy (spec her-flame-and-size-2027-01-01). At 1 ship unit her hull is 6.5 long (flames
 *  aside), so this makes her 5 units: about a third of a planet. */
export const SHIP_SCALE = 0.77;
const HULL_UNITS = 6.5;
/** She never draws smaller than this on screen, so she can still be found from far away. */
export const SHIP_MIN_PX = 6;

/** Her scale at `distance` from the camera: SHIP_SCALE, or more if she would fall under SHIP_MIN_PX. */
export function shipScaleAt(distance: number, fovDeg: number, viewH: number): number {
  if (!(distance > 0) || !(viewH > 0)) return SHIP_SCALE;
  const pxPerUnit = viewH / (2 * Math.tan((fovDeg * Math.PI) / 360) * distance);
  return Math.max(SHIP_SCALE, SHIP_MIN_PX / (HULL_UNITS * pxPerUnit));
}
