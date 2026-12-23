import * as THREE from "three";
import { shared } from "./atmosphere";
import { skyGlsl, skyUniforms } from "./skyShader";

export interface SkySurface {
  /** How much sky the surface mirrors when seen head-on (0 to 1). */
  mirror: number;
  /** Extra mirroring at grazing angles (0 to 1). */
  grazing: number;
  /** Softness of the reflection: 0 = sharp, 6 = very soft. */
  blur: number;
  /** Warm light along edges that face the sun. */
  rim?: number;
  /** Neutral light bounced up from the road, which keeps paint colours true in blue shade. */
  fill?: number;
  /** Brightens direct sun, so low light still reads on flat ground. */
  sunBoost?: number;
  /** Painted per-pixel guide: red = glass, green = lamp. Uses the same UVs as `map`. */
  mask?: THREE.Texture;
}

/** Tinted glass: how strongly it mirrors the sky head-on. The rest shows the cabin. */
const GLASS_MIRROR = 0.5;
/**
 * Flat windows seen from road height only mirror a thin strip of horizon. Stretching the
 * reflection upward shows the sky gradient and clouds, as gently curved coach glass does.
 * Rays that would hit the ground are folded up for the same reason.
 */
const GLASS_STRETCH = 4.2;
/** Light output of lamps in the HDR scene; far above BLOOM_THRESHOLD, so only these glow. */
const LAMP_POWER = 11;

/** Adds sky reflections, a sun rim, glass and lamps on top of three's PBR lighting. */
export function withSky<T extends THREE.MeshStandardMaterial>(material: T, options: SkySurface): T {
  const { mirror, grazing, blur, rim = 0, fill = 0, sunBoost = 1, mask } = options;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, skyUniforms, {
      uLamps: shared.uLamps,
      uMirror: { value: mirror },
      uGrazing: { value: grazing },
      uBlur: { value: blur },
      uRim: { value: rim },
      uFill: { value: fill },
      uSunBoost: { value: sunBoost },
      uMask: { value: mask ?? null },
    });
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        ${skyGlsl}
        uniform float uLamps, uMirror, uGrazing, uBlur, uRim, uFill, uSunBoost;
        uniform sampler2D uMask;
        /** Sky above, a low dark treeline, and shaded ground below. */
        vec3 surroundings(vec3 dir, float blur) {
          vec3 up = normalize(vec3(dir.x, max(dir.y, 0.004), dir.z));
          vec3 ground = uHorizon * 0.1 + uZenith * 0.12;
          return mix(ground, skyColor(up, blur), smoothstep(-0.03, 0.05, dir.y));
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float glass = 0.0;
        float lamp = 0.0;
        ${mask ? "vec4 guide = texture2D(uMask, vMapUv);\nglass = guide.r;\nlamp = guide.g;" : ""}
        vec3 painted = diffuseColor.rgb;
        // Light that enters a tinted window mostly stays inside.
        diffuseColor.rgb *= mix(1.0, 0.3, glass);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, glass);",
      )
      .replace(
        "#include <lights_fragment_end>",
        "#include <lights_fragment_end>\nreflectedLight.directDiffuse *= uSunBoost;",
      )
      .replace(
        "#include <opaque_fragment>",
        `
        vec3 eye = normalize(vViewPosition);
        vec3 worldNormal = inverseTransformDirection(normal, viewMatrix);
        float facing = clamp(dot(normal, eye), 0.0, 1.0);
        float fresnel = pow(1.0 - facing, 4.0);
        vec3 bounce = reflect(-inverseTransformDirection(eye, viewMatrix), worldNormal);
        bounce.y = mix(bounce.y, bounce.y * (bounce.y > 0.0 ? ${GLASS_STRETCH} : -1.4) + 0.05, glass);
        vec3 sky = surroundings(normalize(bounce), mix(uBlur, 0.8, glass));

        // Glossier spots of the roughness map mirror more.
        float gloss = 1.0 - roughnessFactor;
        float amount = (uMirror + uGrazing * fresnel) * mix(gloss, 1.0, glass);
        amount = mix(amount, ${GLASS_MIRROR} + 0.5 * fresnel, glass) * (1.0 - lamp);
        sky *= mix(vec3(1.0), painted, metalnessFactor);

        outgoingLight += painted * uFill * (1.0 - glass);
        // Cabin lamps glow faintly behind the glass.
        outgoingLight += painted * vec3(1.0, 0.68, 0.38) * glass * (0.12 + 1.5 * uLamps);
        outgoingLight = mix(outgoingLight, sky, clamp(amount, 0.0, 0.95));

        float lit = smoothstep(-0.25, 0.6, dot(worldNormal, uSunDir));
        outgoingLight += uSunColor * pow(1.0 - facing, 4.5) * lit * uRim * (1.0 - glass);
        outgoingLight += painted * lamp * (0.12 + uLamps) * ${LAMP_POWER.toFixed(1)};
        // Keeps pin-sharp sun glints from flickering in the bloom.
        outgoingLight = min(outgoingLight, vec3(12.0));
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `sky-${mask ? "masked" : "plain"}`;
  return material;
}
