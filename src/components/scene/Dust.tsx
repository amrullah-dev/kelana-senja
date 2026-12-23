"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { busDistance, journey } from "@/lib/journey";
import { hash, roadX, roadY } from "@/lib/landscape";
import { shared } from "./atmosphere";

const COUNT = 220;

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCenter;
  uniform vec3 uSunDir;
  attribute float aSeed;
  varying float vLight;
  void main() {
    vec3 box = vec3(38.0, 11.0, 38.0);
    vec3 drift = position + vec3(uTime * (0.25 + aSeed * 0.3), sin(uTime * 0.4 + aSeed * 40.0) * 0.5, uTime * 0.18);
    // Wrap around the bus so there is always dust nearby.
    vec3 local = mod(drift - uCenter + box * 0.5, box) - box * 0.5;
    vec3 world = uCenter + local + vec3(0.0, 5.0, 0.0);
    // Dust is brightest when it floats between the camera and the sun.
    float toward = max(dot(normalize(world - cameraPosition), uSunDir), 0.0);
    // A few motes turn and catch the light for a moment.
    float glint = pow(0.5 + 0.5 * sin(uTime * (0.6 + aSeed) + aSeed * 90.0), 18.0);
    vec4 view = viewMatrix * vec4(world, 1.0);
    vLight = (0.16 + 0.7 * pow(toward, 3.0) + 0.9 * glint) * smoothstep(1.0, 4.0, -view.z);
    gl_PointSize = clamp((34.0 + 46.0 * aSeed) / -view.z, 1.5, 9.0);
    gl_Position = projectionMatrix * view;
  }
`;
const fragmentShader = /* glsl */ `
  uniform vec3 uSunColor;
  uniform float uDust;
  varying float vLight;
  void main() {
    float soft = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(uSunColor * 1.5, soft * vLight * uDust);
  }
`;

/** Dust motes and brief glints floating in the sunlight around the bus. */
export function Dust() {
  const { geometry, material, center } = useMemo(() => {
    const positions: number[] = [];
    const seeds: number[] = [];
    for (let i = 0; i < COUNT; i++) {
      positions.push(hash(i, 1) * 38, hash(i, 2) * 11, hash(i, 3) * 38);
      seeds.push(hash(i, 4));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 1));
    const uCenter = { value: new THREE.Vector3() };
    const m = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { uTime: shared.uTime, uSunDir: shared.uSunDir, uSunColor: shared.uSunColor, uDust: shared.uDust, uCenter },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geometry: g, material: m, center: uCenter.value };
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useFrame(() => {
    const u = busDistance(journey.current);
    center.set(roadX(u), roadY(u), -u);
  });
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
