"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { shared } from "./atmosphere";
import { CLOUD_SPAN, skyGlsl, skyUniforms } from "./skyShader";

const cloudVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Painted once into a texture: R = cumulus cover, G = light on the billows, B = high cirrus,
// A = thickness, which leaves the thin edges free to catch the sun.
const cloudFragment = /* glsl */ `
  varying vec2 vUv;
  vec3 hash3(vec3 p) {
    p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
    return fract(sin(p) * 43758.5453);
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = mix(mix(hash3(i).x, hash3(i + vec3(1, 0, 0)).x, f.x), mix(hash3(i + vec3(0, 1, 0)).x, hash3(i + vec3(1, 1, 0)).x, f.x), f.y);
    float b = mix(mix(hash3(i + vec3(0, 0, 1)).x, hash3(i + vec3(1, 0, 1)).x, f.x), mix(hash3(i + vec3(0, 1, 1)).x, hash3(i + vec3(1)).x, f.x), f.y);
    return mix(a, b, f.z);
  }
  float billow(vec3 p) {
    vec3 cell = floor(p);
    float nearest = 1.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 c = cell + vec3(x, y, z);
      nearest = min(nearest, distance(p, c + hash3(c)));
    }
    return 1.0 - nearest;
  }
  float puffs(vec3 p) {
    return billow(p * 7.0) * 0.58 + billow(p * 17.0 + 7.0) * 0.28 + billow(p * 41.0 + 3.0) * 0.14;
  }
  void main() {
    float angle = vUv.x * 6.2831853;
    float height = vUv.y * ${CLOUD_SPAN};
    vec3 ring = vec3(cos(angle), 0.0, sin(angle));
    vec3 p = ring + vec3(0.0, height, 0.0);
    vec3 side = vec3(-sin(angle), 0.0, cos(angle));

    float tower = noise(ring * 2.1 + 4.0);
    float top = 0.07 + 0.46 * pow(smoothstep(0.35, 0.95, tower), 1.5) + 0.1 * noise(ring * 6.0 + 9.0);
    float here = puffs(p);
    float field = top - height + (here - 0.5) * 0.2;
    float cover = smoothstep(0.0, 0.018, field) * smoothstep(-0.02, 0.05, height);

    float lit = here - puffs(p + (vec3(0.0, 1.0, 0.0) + side * 0.7) * 0.024);
    float light = 0.5 + lit * 1.9 + 0.4 * smoothstep(0.0, 1.0, height / top) - 0.25 * smoothstep(0.0, 0.3, field);

    vec3 streak = vec3(angle * 1.5, height * 13.0 + sin(angle * 2.0) * 1.5, 2.0);
    float wrap = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
    float cirrus = noise(streak) * 0.6 + noise(streak * vec3(4.0, 2.6, 1.0)) * 0.4;
    cirrus = smoothstep(0.55, 0.85, cirrus) * smoothstep(0.25, 0.5, height) * wrap;
    gl_FragColor = vec4(cover, clamp(light, 0.0, 1.0), cirrus, smoothstep(0.0, 0.13, field));
  }
`;

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const skyFragment = /* glsl */ `
  ${skyGlsl}
  varying vec3 vDir;
  void main() {
    vec3 dir = normalize(vDir);
    vec3 color = skyColor(dir, 0.0);
    float sun = max(dot(dir, uSunDir), 0.0);
    // Wide halo, tight halo, then the disc itself, which is bright enough to bloom.
    color += uSunColor * (pow(sun, 14.0) * 0.16 + pow(sun, 220.0) * 0.7);
    color = mix(color, uSunColor * 9.0, smoothstep(0.9992, 0.9995, sun));
    gl_FragColor = vec4(color, 1.0);
  }
`;

function paintClouds(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  // Sharper clouds where the screen is large enough to show them.
  const width = window.innerWidth > 800 ? 5120 : 3072;
  const target = new THREE.WebGLRenderTarget(width, Math.round(width / 4.8), {
    depthBuffer: false,
    wrapS: THREE.RepeatWrapping,
    // Mip levels double as blur for soft reflections.
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const material = new THREE.ShaderMaterial({ vertexShader: cloudVertex, fragmentShader: cloudFragment, depthTest: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(scene, new THREE.Camera());
  renderer.setRenderTarget(previous);
  quad.geometry.dispose();
  material.dispose();
  return target;
}

export function Sky() {
  const dome = useRef<THREE.Mesh>(null);
  const renderer = useThree((state) => state.gl);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => {
    const clouds = paintClouds(renderer);
    shared.uClouds.value = clouds.texture;
    return () => {
      shared.uClouds.value = null;
      clouds.dispose();
    };
  }, [renderer]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ camera }) => dome.current?.position.copy(camera.position));

  return (
    <mesh ref={dome} material={material} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[400, 48, 32]} />
    </mesh>
  );
}
