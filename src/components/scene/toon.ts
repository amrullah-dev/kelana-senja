import * as THREE from "three";
import { shared } from "./atmosphere";

/**
 * Two light tones with a soft painted edge. The dark tone is nearly zero, so the shaded side is
 * coloured by the cool sky light alone.
 */
export const toonRamp = (() => {
  const steps = new Uint8Array([14, 14, 16, 50, 180, 245, 255, 255]);
  const texture = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
})();

const WIND = /* glsl */ `
  #ifdef USE_INSTANCING
    float windPhase = instanceMatrix[3].x * 0.25 + instanceMatrix[3].z * 0.18;
    float windPush = sin(uTime * 1.3 + windPhase) + 0.4 * sin(uTime * 3.1 + windPhase * 2.3 + position.y + position.x * 2.0);
    transformed.x += windPush * uWind * max(position.y, 0.0);
    transformed.z += windPush * uWind * 0.5 * max(position.y, 0.0);
  #endif
`;

interface PlantOptions {
  wind: number;
  /** Shade by the sculpted normals only, so leaf cards read as one round crown. */
  sculpted?: boolean;
}

/** Bends instanced plants in the wind: the higher the vertex, the further it moves. */
export function withWind<T extends THREE.Material>(material: T, { wind, sculpted = false }: PlantOptions): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uWind = { value: wind };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uWind;")
      .replace("#include <begin_vertex>", `vec3 transformed = position;\n${WIND}`);
    if (sculpted) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal = normalize(vNormal);",
      );
    }
  };
  material.customProgramCacheKey = () => `wind-${sculpted}`;
  return material;
}
