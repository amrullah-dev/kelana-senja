"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { GORGE_U } from "@/lib/landscape";
import { shared } from "./atmosphere";
import { skyGlsl, skyUniforms } from "./skyShader";

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  varying float vDepth;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 view = viewMatrix * world;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

const fragmentShader = /* glsl */ `
  ${skyGlsl}
  uniform float uFog;
  uniform vec3 uHaze;
  varying vec3 vWorld;
  varying float vDepth;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    vec2 p = vWorld.xz;
    float swell = noise(p * vec2(0.35, 0.12) + vec2(uTime * 0.5, 0.0));
    float ripple = noise(p * vec2(0.9, 0.3) + vec2(uTime * 0.9, uTime * 0.1));
    float n = swell * 0.6 + ripple * 0.4;
    vec3 toEye = normalize(cameraPosition - vWorld);
    vec3 normal = normalize(vec3((swell - 0.5) * 0.22, 1.0, (ripple - 0.5) * 0.22));
    vec3 deep = mix(uZenith * 0.35, uUpper * 0.5, smoothstep(0.36, 0.62, n));
    vec3 bounce = reflect(-toEye, normal);
    bounce.y = abs(bounce.y) + 0.02;
    float fresnel = 0.06 + 0.94 * pow(1.0 - max(dot(normal, toEye), 0.0), 4.0);
    vec3 color = mix(deep, skyColor(normalize(bounce), 3.0), min(fresnel, 0.85));
    // Broken path of sunlight across the ripples
    float glitter = pow(max(dot(normalize(bounce), uSunDir), 0.0), 90.0) * smoothstep(0.5, 0.66, ripple);
    color += uSunColor * glitter * 2.6;
    color = mix(color, uCloudLit, smoothstep(0.71, 0.73, n) * 0.45);
    float fog = 1.0 - exp(-uFog * uFog * vDepth * vDepth);
    gl_FragColor = vec4(mix(color, uHaze, fog), 1.0);
  }
`;

export function Sea() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { ...skyUniforms, uHaze: shared.uHaze, uFog: shared.uFog },
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  return (
    <>
      <mesh material={material} position={[250, -0.6, -460]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[500, 400]} />
      </mesh>
      <mesh material={material} position={[0, 0.5, -GORGE_U]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[230, 26]} />
      </mesh>
    </>
  );
}
