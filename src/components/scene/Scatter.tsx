"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { coastAmount, gorgeAmount, hash, roadX, roadY, terraceAmount, terrainHeight } from "@/lib/landscape";
import { toonRamp, withWind } from "./toon";

interface Placement {
  matrix: THREE.Matrix4;
  color: THREE.Color;
}

const LEAVES = ["#5f9a45", "#74a84a", "#8fb552", "#4b8850"];
const BLADES = ["#7fb04c", "#a3c25a", "#648f42"];
const FLOWERS = ["#f1c9d2", "#ffffff", "#f3d574"];
const WALLS = ["#e9e0d2", "#d3dbe2", "#dcc9b8", "#cfd6cd", "#efeae2"];
const ROOFS = ["#9c5f4b", "#7e4f46", "#66717f"];

const pick = (palette: readonly string[], n: number) => new THREE.Color(palette[Math.floor(n * palette.length)]);

function place(position: [number, number, number], scale: [number, number, number], turn: number, color: THREE.Color): Placement {
  return {
    matrix: new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)),
      new THREE.Vector3(...scale),
    ),
    color,
  };
}

/** Trees near the road carry more leaf cards and cast shadows; distant ones stay cheap. */
const NEAR = 42;

function plantTrees() {
  const near: Placement[] = [];
  const far: Placement[] = [];
  const trunks: Placement[] = [];
  const bark = new THREE.Color("#594c44");
  for (let i = 0; i < 1300; i++) {
    const u = 70 + hash(i, 1) * 480;
    const x = roadX(u) + (hash(i, 2) - 0.5) * 200;
    const side = x - roadX(u);
    const coast = coastAmount(u);
    if (gorgeAmount(u) > 0 || (coast > 0.2 && side > 0)) continue;
    if (terraceAmount(u) > 0.2 && hash(i, 5) > 0.15) continue;
    // Keep a corridor free for the camera, wider where it films from the roadside.
    const clearing = side > 0 && u > 135 && u < 240 ? 38 : u < 110 ? 16 : coast > 0.2 || Math.abs(u - 255) < 40 ? 27 : 11;
    if (Math.abs(side) < clearing) continue;
    const size = 1.2 + hash(i, 3) * 1.5;
    const y = terrainHeight(x, u);
    trunks.push(place([x, y - 0.2, -u], [size, size * 1.7, size], 0, bark));
    (Math.abs(side) < NEAR ? near : far).push(
      place([x, y + size * 1.3, -u], [size, size * (0.9 + hash(i, 6) * 0.3), size], i, pick(LEAVES, hash(i, 4))),
    );
  }
  return { near, far, trunks };
}

function plantGrass() {
  const list: Placement[] = [];
  for (let i = 0; i < 6500; i++) {
    const u = 72 + hash(i, 41) * 400;
    const side = (hash(i, 42) > 0.5 ? 1 : -1) * (5.2 + hash(i, 43) ** 1.6 * 24);
    if (gorgeAmount(u) > 0 || (terraceAmount(u) > 0.3 && Math.abs(side) > 9) || (coastAmount(u) > 0.2 && side > 0)) continue;
    const x = roadX(u) + side;
    const size = 0.5 + hash(i, 44) * 0.6;
    const flower = hash(i, 45) > 0.94;
    list.push(place([x, terrainHeight(x, u) - 0.05, -u], [size, size, size], i, pick(flower ? FLOWERS : BLADES, hash(i, 46))));
  }
  return list;
}

function buildCity() {
  const walls: Placement[] = [];
  const roofs: Placement[] = [];
  const boxes: Placement[] = [];
  const concrete = new THREE.Color("#a7a9ae");
  for (const direction of [-1, 1]) {
    for (let row = 0; row < 4; row++) {
      for (let u = -165; u < 62; u += 11) {
        const seed = u * 3 + row * 17 + direction;
        if (hash(seed, 1) < 0.1) continue;
        // The right side is an open terminal square, which keeps the sky clear behind the headline.
        const square = direction > 0;
        const width = 7.5 + hash(seed, 2) * 3.2;
        const height = square ? 3.4 + hash(seed, 3) * 2.4 : 4.5 + hash(seed, 3) * 7 + row * 1.4;
        const x = direction * ((square ? 52 : 19) + row * 13 + hash(seed, 4) * 3);
        const top = 1.4 + height;
        walls.push(place([x, 1.4 + height / 2, -u], [9, height, width], 0, pick(WALLS, hash(seed, 5))));
        if (hash(seed, 7) > 0.45) {
          roofs.push(place([x, top + 0.8, -u], [7, 1.6, (width / 9) * 7], 0, pick(ROOFS, hash(seed, 6))));
          continue;
        }
        boxes.push(place([x, top + 0.12, -u], [9.4, 0.3, width + 0.4], 0, concrete));
        boxes.push(place([x + 1.6, top + 0.9, -u - width * 0.2], [2.4, 1.6, 2.2], 0, pick(WALLS, hash(seed, 8))));
        boxes.push(place([x - 2, top + 0.95, -u + width * 0.22], [1.1, 1.4, 1.1], 0, new THREE.Color(hash(seed, 9) > 0.5 ? "#d9822e" : "#4a7fb5")));
      }
    }
  }
  return { walls, roofs, boxes };
}

/** Utility poles and sagging wires: one line through town, one along the hills. */
const LINES = [
  { from: -160, to: 14, side: 7.4 },
  { from: 136, to: 232, side: -8.4 },
] as const;
const SPACING = 24;

function utilityPoles() {
  const poles: Placement[] = [];
  const wires: number[] = [];
  const white = new THREE.Color("#ffffff");
  for (const { from, to, side } of LINES) {
    const at = (u: number) => new THREE.Vector3(roadX(u) + side, terrainHeight(roadX(u) + side, u), -u);
    for (let u = from; u <= to; u += SPACING) {
      const base = at(u);
      poles.push(place([base.x, base.y, base.z], [1, 1, 1], 0, white));
      if (u + SPACING > to) continue;
      const next = at(u + SPACING);
      for (const [offset, up] of [[-0.85, 7.75], [0, 7.75], [0.85, 7.75], [-0.6, 6.95], [0.6, 6.95], [0.12, 5.9]] as const) {
        for (let i = 0; i < 12; i++) {
          for (const k of [i / 12, (i + 1) / 12]) {
            const sag = 4 * k * (1 - k) * (up > 6 ? 0.75 : 1.05);
            wires.push(
              THREE.MathUtils.lerp(base.x, next.x, k) + offset,
              THREE.MathUtils.lerp(base.y, next.y, k) + up - sag,
              THREE.MathUtils.lerp(base.z, next.z, k),
            );
          }
        }
      }
    }
  }
  return { poles, wires };
}

function plantPalms() {
  const list: Placement[] = [];
  const white = new THREE.Color("#ffffff");
  for (let i = 0; i < 46; i++) {
    const u = 330 + hash(i, 31) * 190;
    const side = 8 + hash(i, 32) * 6;
    if (Math.abs(u - 372) < 9) continue;
    const x = roadX(u) + side;
    const size = 0.85 + hash(i, 33) * 0.4;
    list.push(place([x, terrainHeight(x, u) - 0.2, -u], [size, size, size], i * 1.7, white));
  }
  return list;
}

function paint(geometry: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const color = new THREE.Color(hex);
  const count = flat.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return flat;
}

function palmGeometry(): THREE.BufferGeometry {
  const parts = [paint(new THREE.CylinderGeometry(0.13, 0.24, 7, 6).translate(0, 3.5, 0), "#8d7258")];
  for (let i = 0; i < 8; i++) {
    const leaf = new THREE.ConeGeometry(0.42, 3.4, 4).scale(1, 1, 0.22);
    leaf.translate(0, 1.7, 0).rotateX(Math.PI / 2).rotateX(i % 2 ? 0.5 : 0.12);
    parts.push(paint(leaf.rotateY((i / 8) * Math.PI * 2).translate(0, 7, 0), i % 2 ? "#4c8a48" : "#7fb055"));
  }
  return mergeGeometries(parts);
}

function poleGeometry(): THREE.BufferGeometry {
  const grey = "#8b8d92";
  return mergeGeometries([
    paint(new THREE.CylinderGeometry(0.11, 0.17, 8.4, 10).translate(0, 4.2, 0), grey),
    paint(new THREE.BoxGeometry(2.1, 0.12, 0.12).translate(0, 7.6, 0), "#6c6f78"),
    paint(new THREE.BoxGeometry(1.6, 0.1, 0.1).translate(0, 6.85, 0), "#6c6f78"),
    paint(new THREE.CylinderGeometry(0.26, 0.26, 0.8, 14).translate(0.42, 6.05, 0), "#a5a9b0"),
    ...[-0.85, 0, 0.85].map((x) => paint(new THREE.CylinderGeometry(0.05, 0.07, 0.18, 8).translate(x, 7.74, 0), "#efe9dd")),
    paint(new THREE.BoxGeometry(1.5, 0.06, 0.08).translate(-0.75, 5.5, 0), "#6c6f78"),
    paint(new THREE.BoxGeometry(0.6, 0.09, 0.22).translate(-1.5, 5.46, 0), "#f6f0dc"),
  ]);
}

/** Three storeys of windows, balconies, air conditioners and rain marks. */
function facadeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d");
  if (g) {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26; i++) {
      const stain = g.createLinearGradient(0, 0, 0, 200 + hash(i, 61) * 300);
      stain.addColorStop(0, "rgba(90,90,120,0.16)");
      stain.addColorStop(1, "rgba(90,90,120,0)");
      g.fillStyle = stain;
      g.fillRect(hash(i, 62) * 512, 0, 3 + hash(i, 63) * 16, 512);
    }
    for (let row = 0; row < 3; row++) {
      const y = 28 + row * 164;
      g.fillStyle = "rgba(80,84,112,0.35)";
      g.fillRect(0, y + 130, 512, 7);
      for (let col = 0; col < 4; col++) {
        const x = 20 + col * 124;
        const id = row * 4 + col;
        const glass = g.createLinearGradient(x, y, x + 60, y + 96);
        glass.addColorStop(0, "#5d7fa3");
        glass.addColorStop(0.5, "#a9c7d9");
        glass.addColorStop(1, "#4a6384");
        g.fillStyle = "#5b5f70";
        g.fillRect(x - 5, y - 5, 92, 106);
        g.fillStyle = glass;
        g.fillRect(x, y, 82, 96);
        g.fillStyle = hash(id, 64) > 0.5 ? "rgba(246,238,220,0.85)" : "rgba(214,190,178,0.8)";
        g.fillRect(x, y, hash(id, 65) > 0.4 ? 26 : 82, hash(id, 65) > 0.4 ? 96 : 30);
        g.fillStyle = "#5b5f70";
        g.fillRect(x + 39, y, 4, 96);
        g.fillStyle = "rgba(60,64,96,0.3)";
        g.fillRect(x, y, 82, 9);
        if (hash(id, 66) > 0.55) {
          g.fillStyle = "#e3e5e8";
          g.fillRect(x + 48, y + 100, 44, 28);
          g.strokeStyle = "#7d8190";
          g.lineWidth = 2;
          g.strokeRect(x + 48, y + 100, 44, 28);
          g.beginPath();
          g.arc(x + 64, y + 114, 9, 0, Math.PI * 2);
          g.stroke();
        } else if (hash(id, 67) > 0.45) {
          g.strokeStyle = "#6a6e80";
          g.lineWidth = 3;
          for (let i = 0; i <= 9; i++) g.strokeRect(x - 8 + i * 11, y + 74, 0.5, 54);
          g.strokeRect(x - 8, y + 74, 99, 1);
        }
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A clump of brushed leaves on a transparent card. */
function leafTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d");
  if (g) {
    for (let i = 0; i < 150; i++) {
      const angle = hash(i, 71) * Math.PI * 2;
      const reach = Math.sqrt(hash(i, 72)) * 96;
      const tone = 190 + Math.floor(hash(i, 73) * 65);
      g.save();
      g.translate(128 + Math.cos(angle) * reach, 128 + Math.sin(angle) * reach);
      g.rotate(angle + (hash(i, 74) - 0.5) * 1.6);
      g.fillStyle = `rgb(${tone},${tone},${Math.floor(tone * 0.93)})`;
      g.beginPath();
      g.ellipse(0, 0, 13 + hash(i, 75) * 9, 5.5 + hash(i, 76) * 3, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * A crown built from leaf cards scattered over several boughs. Normals point away from the
 * crown centre, so light wraps the tree as one mass while the edge stays leafy.
 */
function crownGeometry(cardsPerBough: number, cardSize: number): THREE.BufferGeometry {
  const boughs = [[0, 1.75, 0, 0.95], [0.85, 1.15, 0.2, 0.75], [-0.85, 1.25, -0.1, 0.78], [0.1, 1.05, 0.85, 0.7], [-0.1, 1.1, -0.85, 0.7], [0.45, 2.2, -0.35, 0.55]] as const;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const center = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const spin = new THREE.Quaternion();
  const front = new THREE.Vector3(0, 0, 1);
  const deep = new THREE.Color("#7d8fa8");
  const tone = new THREE.Color();
  boughs.forEach(([bx, by, bz, radius], b) => {
    for (let i = 0; i < cardsPerBough; i++) {
      const id = b * 40 + i;
      const up = 1 - (2 * (i + 0.5)) / cardsPerBough;
      const turn = i * 2.399 + b;
      const ring = Math.sqrt(1 - up * up);
      facing.set(Math.cos(turn) * ring, up, Math.sin(turn) * ring);
      center.set(bx, by, bz).addScaledVector(facing, radius * 0.72);
      spin.setFromUnitVectors(front, facing).multiply(new THREE.Quaternion().setFromAxisAngle(front, hash(id, 81) * 6.28));
      const size = cardSize * (0.8 + hash(id, 82) * 0.45);
      const start = positions.length / 3;
      for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        corner.set(cx * size, cy * size, 0).applyQuaternion(spin).add(center);
        positions.push(corner.x, corner.y, corner.z);
        facing.set(corner.x, (corner.y - 1.2) * 1.15, corner.z).normalize();
        normals.push(facing.x, facing.y, facing.z);
        uvs.push((cx + 1) / 2, (cy + 1) / 2);
        tone.copy(deep).lerp(new THREE.Color("#ffffff"), THREE.MathUtils.smoothstep(corner.y, 0.5, 2.1));
        colors.push(tone.r, tone.g, tone.b);
      }
      index.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return geometry;
}

/** A tuft of slender blades, dark at the root and light at the tip. */
function grassGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i < 6; i++) {
    const turn = i * 1.9;
    const lean = 0.12 + hash(i, 91) * 0.45;
    const height = 0.6 + hash(i, 92) * 0.5;
    const cx = Math.cos(turn);
    const cz = Math.sin(turn);
    const rx = (hash(i, 93) - 0.5) * 0.5;
    const rz = (hash(i, 94) - 0.5) * 0.5;
    positions.push(rx - cz * 0.045, 0, rz + cx * 0.045, rx + cz * 0.045, 0, rz - cx * 0.045, rx + cx * lean, height, rz + cz * lean);
    colors.push(0.5, 0.62, 0.55, 0.5, 0.62, 0.55, 1, 1, 0.92);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  // Blades light like the ground they grow from.
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: 18 }, () => [0, 1, 0]).flat(), 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

interface InstancesProps {
  items: Placement[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  shadow?: boolean;
}

function Instances({ items, geometry, material, shadow = false }: InstancesProps) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((item, i) => {
      mesh.setMatrixAt(i, item.matrix);
      if (material instanceof THREE.MeshToonMaterial) mesh.setColorAt(i, item.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, material]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={shadow} />;
}

function wireGeometry(points: number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return geometry;
}

function buildAssets(wires: number[]) {
  const toon = (options: THREE.MeshToonMaterialParameters = {}) =>
    new THREE.MeshToonMaterial({ gradientMap: toonRamp, ...options });
  return {
    shapes: {
      crown: crownGeometry(15, 0.5),
      crownFar: crownGeometry(7, 0.68),
      trunk: new THREE.CylinderGeometry(0.07, 0.15, 1.3, 8).translate(0, 0.65, 0),
      grass: grassGeometry(),
      wall: new THREE.BoxGeometry(1, 1, 1),
      roof: new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4),
      palm: palmGeometry(),
      pole: poleGeometry(),
      wires: wireGeometry(wires),
    },
    materials: {
      leaves: withWind(toon({ map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true }), { wind: 0.018, sculpted: true }),
      grass: withWind(toon({ side: THREE.DoubleSide, vertexColors: true }), { wind: 0.12, sculpted: true }),
      palm: withWind(toon({ vertexColors: true }), { wind: 0.014 }),
      plain: toon(),
      painted: toon({ vertexColors: true }),
      walls: toon({ map: facadeTexture() }),
      wires: new THREE.LineBasicMaterial({ color: "#2b3046" }),
    },
  };
}

export function Scatter() {
  const items = useMemo(
    () => ({ ...plantTrees(), ...buildCity(), ...utilityPoles(), grass: plantGrass(), palms: plantPalms() }),
    [],
  );
  const { shapes, materials } = useMemo(() => buildAssets(items.wires), [items]);
  useEffect(
    () => () => {
      Object.values(shapes).forEach((g) => g.dispose());
      materials.walls.map?.dispose();
      materials.leaves.map?.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    },
    [shapes, materials],
  );
  return (
    <>
      <Instances items={items.near} geometry={shapes.crown} material={materials.leaves} shadow />
      <Instances items={items.far} geometry={shapes.crownFar} material={materials.leaves} />
      <Instances items={items.trunks} geometry={shapes.trunk} material={materials.plain} shadow />
      <Instances items={items.grass} geometry={shapes.grass} material={materials.grass} />
      <Instances items={items.walls} geometry={shapes.wall} material={materials.walls} />
      <Instances items={items.roofs} geometry={shapes.roof} material={materials.plain} />
      <Instances items={items.boxes} geometry={shapes.wall} material={materials.plain} />
      <Instances items={items.palms} geometry={shapes.palm} material={materials.palm} shadow />
      <Instances items={items.poles} geometry={shapes.pole} material={materials.painted} shadow />
      <lineSegments geometry={shapes.wires} material={materials.wires} />
    </>
  );
}
