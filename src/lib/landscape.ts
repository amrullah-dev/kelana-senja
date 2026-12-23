/**
 * Pure shape functions for the route. `u` is the distance driven; the road runs towards -z, so z = -u.
 * City (u < 70), rice terraces (100-195), bridge (255), coast (330+).
 */

export const ROAD_START = -180;
export const ROAD_END = 560;
export const GORGE_U = 255;
export const ROAD_HALF_WIDTH = 3.6;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function smoothstep(min: number, max: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

export function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = smoothstep(0, 1, x - xi);
  const v = smoothstep(0, 1, y - yi);
  return lerp(
    lerp(hash(xi, yi), hash(xi + 1, yi), u),
    lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u),
    v,
  );
}

export function roadX(u: number): number {
  return 11 * Math.sin(u * 0.03) * smoothstep(40, 100, u) * (1 - smoothstep(210, 250, u));
}

export function roadY(u: number): number {
  return 1.5 + 11 * smoothstep(70, 200, u) * (1 - smoothstep(272, 368, u));
}

export const cityAmount = (u: number) => 1 - smoothstep(60, 95, u);
export const coastAmount = (u: number) => smoothstep(318, 352, u);
export const terraceAmount = (u: number) => smoothstep(98, 112, u) * (1 - smoothstep(180, 196, u));
export const gorgeAmount = (u: number) => 1 - smoothstep(9, 17, Math.abs(u - GORGE_U));

export const TERRACE_STEP = 1.5;

/** Height of the hills above the road, before terraces are cut into them. */
export function hillRise(x: number, u: number): number {
  const d = Math.abs(x - roadX(u));
  const city = cityAmount(u);
  const coast = coastAmount(u);
  const terrace = terraceAmount(u);

  const rolling = smoothstep(6, 60, d) * (5 + 20 * noise(x * 0.03 + 4, u * 0.03));
  const ridge = smoothstep(55, 110, d) * 22 * noise(x * 0.05, u * 0.04 + 8);
  const rough = noise(x * 0.4, u * 0.4) * 0.6 * smoothstep(6, 10, d) * (1 - terrace);
  return (rolling + ridge) * (1 - city) * (1 - coast * 0.6) + rough * (1 - city);
}

export function terrainHeight(x: number, u: number): number {
  const side = x - roadX(u);
  const d = Math.abs(side);
  const coast = coastAmount(u);
  const terrace = terraceAmount(u);
  let rise = hillRise(x, u);

  // Rice fields: flat steps with a short, steep bank between them.
  const level = rise / TERRACE_STEP;
  const stepped = (Math.floor(level) + smoothstep(0.7, 1, level - Math.floor(level))) * TERRACE_STEP;
  rise = lerp(rise, stepped, terrace * smoothstep(7, 11, d));

  const shoulder = lerp(-0.35, -0.05, smoothstep(ROAD_HALF_WIDTH + 0.2, ROAD_HALF_WIDTH + 2, d));
  let height = roadY(u) + shoulder + rise;
  if (side > 0) height = lerp(height, -5, coast * smoothstep(7, 30, side));
  return lerp(height, -0.5, gorgeAmount(u));
}
