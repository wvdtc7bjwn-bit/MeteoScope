/* Button optics and alongRimMap from Glisse's refraction.ts at
   91ea5e93786588b57c952ba28add1a4192caecc0, MIT. */
import { edgeOf, type Edge, type LensOptions, type Shape } from "./lens";

const RIM_WIDTH = 1.22;
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const GLASS: LensOptions = {
  strength: 2,
  strengthProperty: "--lg-glass-bend",
  dispersion: 0.6,
  dispersionProperty: "--lg-glass-dispersion",
  depth: 0.3,
  maxDepth: 36,
  dome: 0,
  splay: 1,
  relative: true,
  bezel: true,
  paintsLight: true,
};

const GLOW = 0.31;
const GLOW_FALL = 2.1;
const GLOW_REACH = 7;

/** The light of a rim lit along its top and bottom, white, at `density` pixels to the px. */
export function alongRimMap(
  { width, height, radius, exponent = 2 }: Shape,
  shine: number,
  density: number,
): { columns: number; rows: number; data: Uint8ClampedArray } {
  const columns = Math.max(1, Math.round(width * density));
  const rows = Math.max(1, Math.round(height * density));
  const data = new Uint8ClampedArray(columns * rows * 4);
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const corner = clamp(radius, 0, Math.min(halfWidth, halfHeight));
  const half = 0.5 / density;
  const at: Edge = { distance: 0, x: 0, y: 0 };
  // The light lies along the top and the bottom, and the map is asked for as
  // its glass is first seen: the rows between, further in than the light
  // reaches, are passed over unmeasured.
  const band = GLOW_REACH + 2 / density;
  for (let row = 0; row < rows; row++) {
    const y = ((row + 0.5) / rows) * height - halfHeight;
    if (halfHeight - Math.abs(y) > band) continue;
    for (let column = 0; column < columns; column++) {
      const x = ((column + 0.5) / columns) * width - halfWidth;
      edgeOf(x, y, halfWidth, halfHeight, corner, exponent, at);
      const depth = -at.distance;
      if (depth < -half || depth > GLOW_REACH) continue;
      // How far the nearest edge's outward normal points up or down: 1 where
      // the edge lies flat, under the light, and 0 where it stands upright.
      const facing = at.y;
      if (facing <= 0) continue;
      const inside = Math.max(0, depth);
      const along = inside / RIM_WIDTH;
      const line = along < 1 ? 1 - along ** 1.5 : 0;
      const glow = GLOW * Math.exp(-inside / GLOW_FALL) * (1 - inside / GLOW_REACH);
      // Dimmed by how much of the pixel the shape covers.
      const alpha = shine * facing ** 3 * Math.max(line, glow) * clamp((depth + half) * density, 0, 1);
      if (alpha <= 0) continue;
      const i = (row * columns + column) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(255 * alpha);
    }
  }
  return { columns, rows, data };
}
