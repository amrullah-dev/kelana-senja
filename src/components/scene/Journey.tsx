"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { busDistance, cameraShots, journey } from "@/lib/journey";
import { lerp, roadX, roadY, smoothstep, terrainHeight } from "@/lib/landscape";
import { createAtmosphere, shared } from "./atmosphere";

const UP = new THREE.Vector3(0, 1, 0);

/** Films the bus from a different angle at every stop while golden hour turns into twilight. */
export function Journey() {
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemisphere = useRef<THREE.HemisphereLight>(null);
  const fog = useRef<THREE.FogExp2>(null);
  const scratch = useMemo(() => ({ bus: new THREE.Vector3(), offset: new THREE.Vector3(), view: new THREE.Vector3(), shot: journey.current }), []);
  const applyAtmosphere = useMemo(createAtmosphere, []);

  useFrame(({ camera, size, gl }, delta) => {
    const step = Math.min(delta, 0.1);
    shared.uTime.value += step;
    const before = busDistance(journey.current);
    journey.current = THREE.MathUtils.damp(journey.current, journey.target, 4, step);
    const speed = step > 0 ? (busDistance(journey.current) - before) / step : 0;
    journey.speed = THREE.MathUtils.damp(journey.speed, speed, 7, step);
    const t = journey.current;
    const u = busDistance(t);
    // 0 on phones, 1 on wide screens, where the bus shares the frame with the text column.
    const wide = smoothstep(0.8, 1.6, size.width / size.height);

    const { bus, offset, view } = scratch;
    // The camera angle eases in a little behind the bus, like an operator following it.
    scratch.shot = THREE.MathUtils.damp(scratch.shot, t, 2.4, step);
    bus.set(roadX(u) - 1.75, roadY(u) + 1.85, -u);
    cameraShots.getPoint(scratch.shot, offset);
    // Further away than a wide lens would be: the longer lens keeps the coach from looking like a toy.
    const distance = lerp(2.05, 1.26, wide);
    offset.set(offset.x * distance, offset.y * 1.2, -offset.z * distance);
    offset.applyAxisAngle(UP, -Math.atan((roadX(u + 3) - roadX(u - 3)) / 6));

    camera.position.copy(bus).add(offset);
    camera.position.y = Math.max(camera.position.y, terrainHeight(camera.position.x, -camera.position.z) + 1.2);
    camera.lookAt(bus);
    // Turn away from the bus so it sits to the right of the text, and lower on phones.
    camera.rotateY(0.225 * wide);
    const headline = 0.065 * wide * (1 - smoothstep(0, 0.12, t));
    camera.rotateX(lerp(0.165, 0.083, wide) + headline);

    if (sun.current && hemisphere.current && fog.current) {
      camera.getWorldDirection(view);
      applyAtmosphere(t, { sun: sun.current, sky: hemisphere.current, fog: fog.current, renderer: gl, subject: bus, view });
    }
  });

  return (
    <>
      <fogExp2 ref={fog} attach="fog" args={["#ffd3a3", 0.006]} />
      <hemisphereLight ref={hemisphere} args={["#6b8fd4", "#3b3556", 4.5]} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-radius={2.5}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.05}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-camera-near={1}
        shadow-camera-far={150}
      />
    </>
  );
}
