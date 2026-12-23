"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { withSky } from "./surface";
import { toonRamp } from "./toon";
import { GORGE_U, hash, ROAD_END, ROAD_HALF_WIDTH, ROAD_START, roadX, roadY } from "@/lib/landscape";

interface Edge {
  /** Sideways offset from the road centre. */
  side: number;
  /** Height above the road. */
  up: number;
}

/** A strip that follows the road between two edges: flat for asphalt, upright for rails. */
function strip(from: number, to: number, a: Edge, b: Edge): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const count = Math.ceil((to - from) / 2);
  for (let i = 0; i <= count; i++) {
    const u = from + ((to - from) * i) / count;
    for (const [edge, across] of [[a, 0], [b, 1]] as const) {
      positions.push(roadX(u) + edge.side, roadY(u) + edge.up, -u);
      uvs.push(across, u / 9);
    }
    if (i < count) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function asphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const g = canvas.getContext("2d");
  if (g) {
    g.fillStyle = "#6c6a6e";
    g.fillRect(0, 0, 512, 512);
    // Worn wheel tracks and brushed grain
    for (const x of [70, 175, 285, 390]) {
      const track = g.createLinearGradient(x, 0, x + 56, 0);
      track.addColorStop(0, "rgba(44,42,52,0)");
      track.addColorStop(0.5, "rgba(44,42,52,0.28)");
      track.addColorStop(1, "rgba(44,42,52,0)");
      g.fillStyle = track;
      g.fillRect(x, 0, 56, 512);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = hash(i, 3) > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(20,22,40,0.07)";
      g.fillRect(hash(i, 1) * 512, hash(i, 2) * 512, 2 + hash(i, 4) * 3, 8 + hash(i, 5) * 26);
    }
    g.fillStyle = "rgba(246,245,238,0.92)";
    g.fillRect(24, 0, 11, 512);
    g.fillRect(477, 0, 11, 512);
    g.fillRect(249, 0, 14, 240);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Fine grain for the road: rough aggregate, polished smoother where tyres run. */
function asphaltRoughness(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const g = canvas.getContext("2d");
  if (g) {
    const image = g.createImageData(512, 512);
    for (let i = 0; i < 512 * 512; i++) {
      const x = i % 512;
      // Same tyre tracks as the colour texture
      const track = [98, 203, 313, 418].reduce((sum, center) => sum + Math.exp(-(((x - center) / 22) ** 2)), 0);
      const roughness = 0.9 - 0.36 * Math.min(track, 1) + (hash(i, 7) - 0.5) * 0.22;
      image.data.set([0, THREE.MathUtils.clamp(roughness, 0, 1) * 255, 0, 255], i * 4);
    }
    g.putImageData(image, 0, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Asphalt that picks up the sky at grazing angles, most along the tyre tracks. */
function asphaltMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    map: asphaltTexture(),
    roughnessMap: asphaltRoughness(),
    roughness: 1,
    side: THREE.DoubleSide,
  });
  return withSky(material, { mirror: 0, grazing: 1.1, blur: 5, sunBoost: 2.4 });
}

const W = ROAD_HALF_WIDTH;
const BRIDGE_FROM = GORGE_U - 19;
const BRIDGE_TO = GORGE_U + 19;
const COAST_FROM = 325;

function posts(from: number, to: number, side: number): [number, number, number][] {
  const list: [number, number, number][] = [];
  for (let u = from; u <= to; u += 3) list.push([roadX(u) + side, roadY(u) + 0.4, -u]);
  return list;
}

export function Road() {
  const parts = useMemo(() => {
    const rail = (from: number, to: number, side: number) => strip(from, to, { side, up: 0.5 }, { side, up: 0.85 });
    return {
      asphalt: strip(ROAD_START, ROAD_END, { side: -W, up: 0 }, { side: W, up: 0 }),
      rails: [rail(BRIDGE_FROM, BRIDGE_TO, -W - 0.3), rail(BRIDGE_FROM, BRIDGE_TO, W + 0.3), rail(COAST_FROM, ROAD_END, W + 0.5)],
      deck: [
        strip(BRIDGE_FROM, BRIDGE_TO, { side: -W - 0.5, up: -1.3 }, { side: -W - 0.5, up: 0.12 }),
        strip(BRIDGE_FROM, BRIDGE_TO, { side: W + 0.5, up: -1.3 }, { side: W + 0.5, up: 0.12 }),
        strip(BRIDGE_FROM, BRIDGE_TO, { side: -W - 0.5, up: -0.04 }, { side: W + 0.5, up: -0.04 }),
        strip(BRIDGE_FROM, BRIDGE_TO, { side: -W - 0.5, up: -1.3 }, { side: W + 0.5, up: -1.3 }),
      ],
      posts: [
        ...posts(BRIDGE_FROM, BRIDGE_TO, -W - 0.3),
        ...posts(BRIDGE_FROM, BRIDGE_TO, W + 0.3),
        ...posts(COAST_FROM, 450, W + 0.5),
      ],
      surface: asphaltMaterial(),
    };
  }, []);
  useEffect(
    () => () => {
      [parts.asphalt, ...parts.rails, ...parts.deck].forEach((g) => g.dispose());
      parts.surface.map?.dispose();
      parts.surface.roughnessMap?.dispose();
      parts.surface.dispose();
    },
    [parts],
  );

  return (
    <>
      <mesh geometry={parts.asphalt} material={parts.surface} receiveShadow />
      {parts.rails.map((geometry) => (
        <mesh key={geometry.uuid} geometry={geometry}>
          <meshToonMaterial gradientMap={toonRamp} color="#f4f4ee" side={THREE.DoubleSide} />
        </mesh>
      ))}
      {parts.deck.map((geometry) => (
        <mesh key={geometry.uuid} geometry={geometry}>
          <meshToonMaterial gradientMap={toonRamp} color="#cfc9c0" side={THREE.DoubleSide} />
        </mesh>
      ))}
      {parts.posts.map((position) => (
        <mesh key={position.join()} position={position}>
          <boxGeometry args={[0.14, 0.9, 0.14]} />
          <meshToonMaterial gradientMap={toonRamp} color="#a9adb8" />
        </mesh>
      ))}
      {[-9, 9].map((offset) => (
        <mesh key={offset} position={[roadX(GORGE_U + offset), roadY(GORGE_U) - 7.2, -GORGE_U - offset]}>
          <boxGeometry args={[5.6, 12, 1.5]} />
          <meshToonMaterial gradientMap={toonRamp} color="#b9b2ab" />
        </mesh>
      ))}
    </>
  );
}
