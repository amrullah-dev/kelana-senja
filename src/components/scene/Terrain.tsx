"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  cityAmount,
  coastAmount,
  gorgeAmount,
  hillRise,
  lerp,
  ROAD_END,
  ROAD_START,
  roadX,
  smoothstep,
  terraceAmount,
  terrainHeight,
  TERRACE_STEP,
} from "@/lib/landscape";
import { toonRamp } from "./toon";

const HALF_WIDTH = 115;
const STEP = 1.75;

function buildTerrain(): THREE.BufferGeometry {
  const cols = Math.round((HALF_WIDTH * 2) / STEP);
  const rows = Math.round((ROAD_END - ROAD_START) / STEP);
  const positions: number[] = [];
  const normals: number[] = [];
  const zones: number[] = [];
  const levels: number[] = [];
  const index: number[] = [];
  const normal = new THREE.Vector3();

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const x = -HALF_WIDTH + c * STEP;
      const u = ROAD_START + r * STEP;
      const side = x - roadX(u);
      const d = Math.abs(side);
      positions.push(x, terrainHeight(x, u), -u);
      // Normals come from the height function itself, so hills shade as smooth curves.
      const e = 1.2;
      normal
        .set(terrainHeight(x - e, u) - terrainHeight(x + e, u), 2 * e, terrainHeight(x, u + e) - terrainHeight(x, u - e))
        .normalize();
      normals.push(normal.x, normal.y, normal.z);

      const paving = cityAmount(u) * lerp(1, 0.35, smoothstep(50, 70, d));
      const sand = side > 0 ? coastAmount(u) * smoothstep(4.5, 7, side) : 0;
      const rock = smoothstep(0.02, 0.2, gorgeAmount(u)) * (1 - smoothstep(0.65, 0.85, normal.y));
      zones.push(paving, sand, rock, terraceAmount(u) * smoothstep(7, 10, d));
      levels.push(hillRise(x, u) / TERRACE_STEP);

      if (r < rows && c < cols) {
        const i = r * (cols + 1) + c;
        index.push(i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("aZone", new THREE.Float32BufferAttribute(zones, 4));
  geometry.setAttribute("aLevel", new THREE.Float32BufferAttribute(levels, 1));
  geometry.setIndex(index);
  return geometry;
}

const COLORS = {
  uGrass: "#5f9b46",
  uGrassLight: "#86b84e",
  uPaddy: "#8dbb42",
  uPaddyLight: "#b9cf5a",
  uBank: "#47763c",
  uPaving: "#a59c93",
  uSand: "#e6cf9f",
  uRock: "#8c8792",
} as const;

// Colours are chosen per pixel, so patches have clean painted edges at any mesh resolution.
const paint = /* glsl */ `
  #include <color_fragment>
  float patchNoise = paintNoise(vGround * 0.11) * 0.7 + paintNoise(vGround * 0.37) * 0.3;
  float brush = paintNoise(vGround * vec2(2.6, 0.9)) * 0.6 + paintNoise(vGround * vec2(6.5, 2.1)) * 0.4;
  vec3 ground = mix(uGrass, uGrassLight, smoothstep(0.38, 0.62, patchNoise + (brush - 0.5) * 0.35));
  ground *= 0.9 + brush * 0.2;
  float stepAt = fract(vLevel);
  float field = paintHash(vec2(floor(vLevel), floor(vGround.y / 14.0)));
  vec3 paddy = mix(uPaddy, uPaddyLight, step(0.5, field));
  float rows = step(0.72, fract(vGround.y * 0.8 + vGround.x * 0.25));
  paddy = mix(paddy, uGrass, rows * 0.35 * step(0.5, field));
  paddy = mix(paddy, uBank, smoothstep(0.66, 0.69, stepAt));
  ground = mix(ground, paddy, smoothstep(0.45, 0.55, vZone.w + (patchNoise - 0.5) * 0.4));
  // Paving slabs, faded out with distance so they never shimmer.
  vec2 slab = abs(fract(vGround / 1.6) - 0.5);
  float joint = smoothstep(0.482, 0.49, max(slab.x, slab.y)) * (1.0 - smoothstep(12.0, 38.0, length(vViewPosition)));
  vec3 paving = uPaving * (0.94 + 0.1 * paintNoise(vGround * 0.6)) * (1.0 - joint * 0.16);
  ground = mix(ground, paving, smoothstep(0.4, 0.5, vZone.x + (patchNoise - 0.5) * 0.3));
  ground = mix(ground, uSand, smoothstep(0.42, 0.5, vZone.y));
  float strata = smoothstep(0.52, 0.56, paintNoise(vec2(vGround.x * 0.25, vHeight * 1.1)));
  ground = mix(ground, uRock * mix(0.82, 1.05, strata), smoothstep(0.42, 0.5, vZone.z));
  diffuseColor.rgb = ground;
`;

function terrainMaterial(): THREE.MeshToonMaterial {
  const material = new THREE.MeshToonMaterial({ gradientMap: toonRamp, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    for (const [key, hex] of Object.entries(COLORS)) shader.uniforms[key] = { value: new THREE.Color(hex) };
    const varyings = "varying vec4 vZone;\nvarying float vLevel;\nvarying vec2 vGround;\nvarying float vHeight;\n";
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nattribute vec4 aZone;\nattribute float aLevel;\n${varyings}`)
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvZone = aZone;\nvLevel = aLevel;\nvGround = position.xz;\nvHeight = position.y;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        ${varyings}
        ${Object.keys(COLORS).map((key) => `uniform vec3 ${key};`).join("\n")}
        float paintHash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float paintNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(paintHash(i), paintHash(i + vec2(1, 0)), f.x),
                     mix(paintHash(i + vec2(0, 1)), paintHash(i + vec2(1, 1)), f.x), f.y);
        }`,
      )
      .replace("#include <color_fragment>", paint);
  };
  return material;
}

export function Terrain() {
  const geometry = useMemo(buildTerrain, []);
  const material = useMemo(terrainMaterial, []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return <mesh geometry={geometry} material={material} receiveShadow />;
}
