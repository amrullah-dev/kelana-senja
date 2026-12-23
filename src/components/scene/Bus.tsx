"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { busDistance, journey } from "@/lib/journey";
import { roadX, roadY } from "@/lib/landscape";
import { shared } from "./atmosphere";
import {
  BLUE,
  createBusPaint,
  type BusPaint,
  FRONT,
  FRONT_AXLE,
  HALF_LENGTH,
  HEIGHT,
  REAR_AXLE,
  UPPER_GLASS,
  WHEEL_RADIUS,
  WHITE,
  YELLOW,
} from "./busPaint";
import { BEAM_SIZE, contactShadow, headlightPool, SHADOW_SIZE, TAIL_GLOW_SIZE, tailGlow } from "./contact";
import { withSky } from "./surface";

const LANE = -1.75; // Indonesia drives on the left.
const HALF_WIDTH = 1.26;
const DARK = "#20263c";

type Point = readonly [ahead: number, up: number];

/** Side outline of the coach: upright nose, raked upper windshield, long flat roof. */
const NOSE: readonly Point[] = [[5.74, 0.38], [5.84, 0.95], [5.76, 1.7], [5.66, 2.5], [5.5, 2.75], [5.06, 3.5]];
const OUTLINE: readonly Point[] = [...NOSE, [4.7, 3.68], [-5.4, 3.62], [-5.74, 3.4], [-5.82, 1.2], [-5.74, 0.42]];

function noseAt(up: number): number {
  for (let i = 1; i < NOSE.length; i++) {
    const a = NOSE[i - 1];
    const b = NOSE[i];
    if (a && b && up <= b[1]) return a[0] + ((b[0] - a[0]) * (up - a[1])) / (b[1] - a[1]);
  }
  return NOSE.at(-1)?.[0] ?? 0;
}

const outlineShape = () => new THREE.Shape(OUTLINE.map(([ahead, up]) => new THREE.Vector2(ahead, up)));

function hullGeometry(): THREE.BufferGeometry {
  const bevel = 0.07;
  return new THREE.ExtrudeGeometry(outlineShape(), {
    depth: (HALF_WIDTH - bevel) * 2,
    bevelSize: 0,
    bevelThickness: bevel,
    bevelSegments: 2,
  })
    .translate(0, 0, -(HALF_WIDTH - bevel))
    .rotateY(Math.PI / 2);
}

/** Flat painted flank. The two sides are laid out separately so lettering is never mirrored. */
function flankGeometry(kerb: boolean): THREE.BufferGeometry {
  const geometry = new THREE.ShapeGeometry(outlineShape());
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < position.count; i++) {
    const ahead = position.getX(i);
    uv.setXY(i, (kerb ? HALF_LENGTH - ahead : HALF_LENGTH + ahead) / (HALF_LENGTH * 2), position.getY(i) / HEIGHT);
  }
  const side = HALF_WIDTH + 0.004;
  if (kerb) {
    // Face -x: reverse the winding, then lay the shape on the left side.
    const index = geometry.getIndex();
    if (index) for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      index.setX(i, index.getX(i + 1));
      index.setX(i + 1, a);
    }
    geometry.rotateY(Math.PI / 2).translate(-side, 0, 0);
  } else geometry.rotateY(Math.PI / 2).translate(side, 0, 0);
  geometry.computeVertexNormals();
  return geometry;
}

/** A painted panel wrapped over the nose, bulging forward in the middle like curved glass. */
function noseGeometry(width: number, low: number, high: number, bulge: number): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(width, high - low, 16, 12);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const up = position.getY(i) + (high + low) / 2;
    const across = (x / (width / 2)) ** 2;
    position.setXYZ(i, -x, up, -(noseAt(up) + 0.012 + bulge * (1 - across)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function buildShapes() {
  return {
    hull: hullGeometry(),
    kerb: flankGeometry(true),
    road: flankGeometry(false),
    front: noseGeometry(FRONT.width, FRONT.low, FRONT.high, 0.12),
    upper: noseGeometry(UPPER_GLASS.width, UPPER_GLASS.low, UPPER_GLASS.high, 0.08),
    visor: new RoundedBoxGeometry(2.66, 0.27, 0.42, 4, 0.1),
    visorFace: new THREE.PlaneGeometry(2.4, 0.22),
    arm: new THREE.CapsuleGeometry(0.045, 0.46, 4, 10).rotateZ(Math.PI / 2),
    mirror: new RoundedBoxGeometry(0.2, 0.62, 0.17, 5, 0.075),
    roofPod: new RoundedBoxGeometry(1.75, 0.26, 3.9, 4, 0.12),
    roofBand: new RoundedBoxGeometry(1.77, 0.265, 1.1, 4, 0.12),
    tire: new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.3, 40).rotateZ(Math.PI / 2),
    rim: new THREE.CylinderGeometry(0.31, 0.34, 0.03, 32).rotateZ(Math.PI / 2),
    dish: new THREE.CylinderGeometry(0.13, 0.2, 0.05, 24).rotateZ(Math.PI / 2),
    nut: new THREE.SphereGeometry(0.024, 8, 6),
    rear: new THREE.PlaneGeometry(2.5, 3),
    shadow: new THREE.PlaneGeometry(...SHADOW_SIZE).rotateX(-Math.PI / 2),
    beam: new THREE.PlaneGeometry(...BEAM_SIZE).rotateX(-Math.PI / 2),
    tail: new THREE.PlaneGeometry(...TAIL_GLOW_SIZE),
  };
}

/** Concentric scratches left by polishing a wheel. */
function brushedMetal(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d");
  if (g) {
    for (let r = 180; r > 0; r--) {
      const tone = 205 + Math.round(Math.sin(r * 12.9898) * 26);
      g.fillStyle = `rgb(${tone},${tone},${tone + 4})`;
      g.beginPath();
      g.arc(128, 128, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Real paint, glass, metal and rubber. Roughness: 0 = mirror, 1 = chalk. */
function buildMaterials(paint: BusPaint) {
  // Coach paint: a satin base under a thin clearcoat that keeps the sun highlight crisp.
  const coat = (options: THREE.MeshPhysicalMaterialParameters, mask?: THREE.Texture) =>
    withSky(new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.16, specularIntensity: 0.1, ...options }), {
      mirror: 0.06,
      grazing: 0.5,
      blur: 3.5,
      rim: 1.2,
      fill: 0.16,
      sunBoost: 1.5,
      mask,
    });
  const glow = (map: THREE.Texture) =>
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  return {
    body: coat({ color: WHITE }),
    kerb: coat({ map: paint.kerb }, paint.kerbGuide),
    road: coat({ map: paint.road }, paint.roadGuide),
    front: coat({ map: paint.front }, paint.frontGuide),
    upper: coat({ map: paint.upper }, paint.upperGuide),
    rear: coat({ map: paint.rear }, paint.rearGuide),
    visor: coat({ map: paint.visor }),
    yellow: coat({ color: YELLOW }),
    blue: coat({ color: BLUE }),
    trim: new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.6 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#1d1c24", roughness: 0.96 }),
    metal: withSky(new THREE.MeshStandardMaterial({ map: brushedMetal(), metalness: 0.9, roughness: 0.34 }), {
      mirror: 0.75,
      grazing: 0.4,
      blur: 4,
      rim: 0.5,
    }),
    nuts: new THREE.MeshStandardMaterial({ color: "#5d667e", metalness: 0.5, roughness: 0.4 }),
    shadow: new THREE.MeshBasicMaterial({ map: contactShadow(), transparent: true, depthWrite: false }),
    beam: glow(headlightPool()),
    tail: glow(tailGlow()),
  };
}

const WHEELS = [-1, 1].flatMap((side) => [-FRONT_AXLE, -REAR_AXLE].map((z) => [side, z] as const));
const NUTS = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2);

export function Bus() {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const wheels = useRef<(THREE.Group | null)[]>([]);

  const shapes = useMemo(buildShapes, []);
  const paint = useMemo(createBusPaint, []);
  const materials = useMemo(() => buildMaterials(paint), [paint]);
  useEffect(
    () => () => {
      Object.values(shapes).forEach((g) => g.dispose());
      Object.values(paint).forEach((t) => t.dispose());
      materials.metal.map?.dispose();
      materials.shadow.map?.dispose();
      materials.beam.map?.dispose();
      materials.tail.map?.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    },
    [shapes, paint, materials],
  );

  useFrame(() => {
    const u = busDistance(journey.current);
    const time = shared.uTime.value;
    const pace = THREE.MathUtils.clamp(journey.speed / 45, -1, 1);
    const effort = Math.abs(pace);
    const slope = (f: (v: number) => number, at = u) => (f(at + 3) - f(at - 3)) / 6;

    group.current?.position.set(roadX(u) + LANE, (roadY(u + 3) + roadY(u - 3)) / 2, -u);
    group.current?.rotation.set(Math.atan(slope(roadY)), -Math.atan(slope(roadX)), 0, "YXZ");
    wheels.current.forEach((wheel) => {
      if (wheel) wheel.rotation.x = -u / WHEEL_RADIUS;
    });

    // Air suspension: small, layered movements instead of a visible bounce.
    if (body.current) {
      const bend = slope(roadX, u + 4) - slope(roadX, u - 4);
      body.current.position.y = Math.sin(u * 0.9) * 0.012 * effort + Math.sin(time * 14) * 0.0015;
      body.current.rotation.set(pace * 0.012 + Math.sin(u * 0.55) * 0.004 * effort, 0, bend * 0.45 * effort);
    }
    materials.beam.opacity = shared.uLamps.value;
    materials.tail.opacity = 0.25 + 0.75 * shared.uLamps.value;
  });

  return (
    <group ref={group}>
      {/* Lie just above the asphalt, so the coach stands on the road instead of floating. */}
      <mesh geometry={shapes.shadow} material={materials.shadow} position-y={0.025} renderOrder={1} />
      <mesh geometry={shapes.beam} material={materials.beam} position={[0, 0.035, -HALF_LENGTH - BEAM_SIZE[1] / 2]} renderOrder={2} />

      <group ref={body}>
        <mesh geometry={shapes.hull} material={materials.body} castShadow receiveShadow />
        <mesh geometry={shapes.kerb} material={materials.kerb} receiveShadow />
        <mesh geometry={shapes.road} material={materials.road} receiveShadow />
        <mesh geometry={shapes.front} material={materials.front} receiveShadow />
        <mesh geometry={shapes.upper} material={materials.upper} receiveShadow />
        <mesh geometry={shapes.rear} material={materials.rear} position={[0, 1.9, HALF_LENGTH - 0.005]} receiveShadow />

        {[-1, 1].map((side) => (
          <mesh key={side} geometry={shapes.tail} material={materials.tail} position={[side * 1.0, 1.4, HALF_LENGTH + 0.05]} renderOrder={3} />
        ))}

        <mesh geometry={shapes.visor} material={materials.yellow} position={[0, 2.6, -5.72]} castShadow />
        <mesh geometry={shapes.visorFace} material={materials.visor} position={[0, 2.6, -5.935]} rotation-y={Math.PI} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh geometry={shapes.arm} material={materials.trim} position={[side * 1.42, 2.62, -5.9]} rotation-y={side * 0.35} />
            <mesh geometry={shapes.mirror} material={materials.yellow} position={[side * 1.68, 2.3, -6.0]} castShadow />
          </group>
        ))}

        <mesh geometry={shapes.roofPod} material={materials.blue} position={[0, 3.74, 1.1]} castShadow />
        <mesh geometry={shapes.roofBand} material={materials.yellow} position={[0, 3.74, -0.3]} />
      </group>

      {WHEELS.map(([side, z], i) => (
        <group
          key={`${side}:${z}`}
          position={[side * 1.15, WHEEL_RADIUS, z]}
          ref={(node) => {
            wheels.current[i] = node;
          }}
        >
          <mesh geometry={shapes.tire} material={materials.rubber} castShadow />
          <mesh geometry={shapes.rim} material={materials.metal} position-x={side * 0.152} />
          <mesh geometry={shapes.dish} material={materials.metal} position-x={side * 0.17} />
          {NUTS.map((angle) => (
            <mesh
              key={angle}
              geometry={shapes.nut}
              material={materials.nuts}
              position={[side * 0.172, Math.cos(angle) * 0.245, Math.sin(angle) * 0.245]}
            />
          ))}
        </group>
      ))}
    </group>
  );
}
