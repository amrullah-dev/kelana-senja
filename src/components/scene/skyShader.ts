import { shared } from "./atmosphere";

/** Elevation covered by the cloud painting, in radians. */
export const CLOUD_SPAN = 0.96;

/** Uniforms needed by any shader that includes `skyGlsl`. */
export const skyUniforms = {
  uTime: shared.uTime,
  uClouds: shared.uClouds,
  uZenith: shared.uZenith,
  uUpper: shared.uUpper,
  uMid: shared.uMid,
  uHorizon: shared.uHorizon,
  uGlow: shared.uGlow,
  uOpposite: shared.uOpposite,
  uCloudLit: shared.uCloudLit,
  uCloudBody: shared.uCloudBody,
  uCloudShade: shared.uCloudShade,
  uSunDir: shared.uSunDir,
  uSunColor: shared.uSunColor,
};

/**
 * The sky as a function of direction. The dome, bus glass, asphalt and sea all call it, so every
 * reflection matches the sky above without rendering an environment map.
 */
export const skyGlsl = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uClouds;
  uniform vec3 uZenith, uUpper, uMid, uHorizon, uGlow, uOpposite;
  uniform vec3 uCloudLit, uCloudBody, uCloudShade, uSunDir, uSunColor;

  /** blur: 0 = sharp, 6 = very soft (mip level of the cloud painting). */
  vec3 skyColor(vec3 dir, float blur) {
    float height = asin(clamp(dir.y, -1.0, 1.0));
    float side = 0.5 + 0.5 * dot(normalize(dir.xz + 1e-5), normalize(uSunDir.xz));

    // Horizon: amber near the sun, rosy on the far side, then cyan, cerulean and sapphire.
    vec3 low = mix(uOpposite, uHorizon, smoothstep(0.15, 0.75, side));
    low = mix(low, uGlow, pow(side, 7.0) * (1.0 - smoothstep(0.02, 0.26, height)));
    vec3 color = mix(low, uMid, smoothstep(0.04, 0.24, height));
    color = mix(color, uUpper, smoothstep(0.2, 0.5, height));
    color = mix(color, uZenith, smoothstep(0.42, 1.0, height));

    float turn = atan(dir.z, dir.x) / 6.2831853 + 0.29 + uTime * 0.0006;
    vec4 cloud = textureLod(uClouds, vec2(turn, height / ${CLOUD_SPAN}), blur);
    float above = step(0.0, height) * step(height, ${CLOUD_SPAN} * 0.99);
    color = mix(color, mix(uCloudLit, uMid, 0.35), cloud.b * 0.35 * above);

    // Cumulus: cool shade below, warm body, bright billows, and a glowing edge toward the sun.
    vec3 body = mix(uCloudShade, uCloudBody, smoothstep(0.12, 0.44, cloud.g));
    body = mix(body, uCloudLit, smoothstep(0.46, 0.68, cloud.g));
    float edge = (1.0 - cloud.a) * (0.3 + 0.7 * smoothstep(0.45, 1.0, side));
    body = mix(body, uCloudLit * 1.12, edge * 0.8);
    body = mix(low, body, smoothstep(0.0, 0.17, height) * 0.8 + 0.12);
    return mix(color, body, cloud.r * above);
  }
`;
