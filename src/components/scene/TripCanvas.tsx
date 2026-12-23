"use client";

import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { Bus } from "./Bus";
import { Dust } from "./Dust";
import { Effects } from "./Effects";
import { Journey } from "./Journey";
import { Road } from "./Road";
import { Scatter } from "./Scatter";
import { Sea } from "./Sea";
import { Sky } from "./Sky";
import { Terrain } from "./Terrain";
import { Travellers } from "./Travellers";

export default function TripCanvas() {
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.5]}
      // Edges are smoothed in the HDR target in Effects, so the canvas needs no antialiasing.
      gl={{ antialias: false, toneMapping: THREE.ACESFilmicToneMapping }}
      // 38 degrees is close to a 50 mm film lens: natural proportions, no wide-angle stretch.
      camera={{ fov: 38, near: 0.3, far: 520, position: [-8, 4, -34] }}
    >
      <Journey />
      <Terrain />
      <Road />
      <Sea />
      <Scatter />
      <Bus />
      <Sky />
      <Travellers />
      <Dust />
      <Effects />
    </Canvas>
  );
}
