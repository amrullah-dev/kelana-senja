import * as THREE from "three";
import { FRONT_AXLE, HALF_LENGTH, REAR_AXLE } from "./busPaint";

/** Size in metres of the painted decals that lie flat on the road. */
export const SHADOW_SIZE = [5.2, 14.4] as const;
export const BEAM_SIZE = [7, 13] as const;

type Shade = (x: number, z: number) => number;

/** Paints a soft alpha texture from a function of metres; z points backwards along the bus. */
function decal([width, length]: readonly [number, number], color: string, shade: Shade): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  if (g) {
    const image = g.createImageData(canvas.width, canvas.height);
    const tone = new THREE.Color(color).getHex();
    for (let py = 0; py < canvas.height; py++) {
      for (let px = 0; px < canvas.width; px++) {
        const x = ((px + 0.5) / canvas.width - 0.5) * width;
        const z = ((py + 0.5) / canvas.height - 0.5) * length;
        const alpha = THREE.MathUtils.clamp(shade(x, z), 0, 1);
        image.data.set([tone >> 16, (tone >> 8) & 255, tone & 255, alpha * 255], (py * canvas.width + px) * 4);
      }
    }
    g.putImageData(image, 0, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const outside = (x: number, z: number, halfWidth: number, halfLength: number) =>
  Math.hypot(Math.max(Math.abs(x) - halfWidth, 0), Math.max(Math.abs(z) - halfLength, 0));

/** Occlusion under the chassis, darkest where each tyre meets the road. */
export function contactShadow(): THREE.CanvasTexture {
  return decal(SHADOW_SIZE, "#130f24", (x, z) => {
    const chassis = 0.84 * Math.exp(-((outside(x, z, 1.05, HALF_LENGTH - 0.25) / 0.5) ** 2));
    let open = 1 - chassis;
    for (const axle of [-FRONT_AXLE, -REAR_AXLE]) {
      const tyre = outside(Math.abs(x) - 1.15, z - axle, 0.13, 0.2);
      open *= 1 - 0.92 * Math.exp(-((tyre / 0.24) ** 2));
    }
    return 1 - open;
  });
}

export const TAIL_GLOW_SIZE = [1.5, 1.7] as const;

/** Red halo around each LED taillight. Pure red is too dark for the bloom pass to pick up. */
export function tailGlow(): THREE.CanvasTexture {
  return decal(TAIL_GLOW_SIZE, "#ff1c14", (x, y) => {
    const edge = THREE.MathUtils.smoothstep(0.7 - Math.hypot(x, y), 0, 0.5);
    return 0.5 * edge * Math.exp(-((outside(x, y, 0.1, 0.17) / 0.24) ** 2));
  });
}

/** Warm pool of light thrown by the headlights. */
export function headlightPool(): THREE.CanvasTexture {
  const [, length] = BEAM_SIZE;
  return decal(BEAM_SIZE, "#ffc27a", (x, z) => {
    const ahead = 0.5 - z / length; // 0 at the bumper, 1 at the far end
    const spread = 0.55 + ahead * 1.5;
    const beam = (side: number) => Math.exp(-(((x - side * 0.85) / spread) ** 2));
    return 0.62 * (beam(-1) + beam(1)) * THREE.MathUtils.smoothstep(ahead, 0, 0.12) * (1 - ahead) ** 1.6;
  });
}
