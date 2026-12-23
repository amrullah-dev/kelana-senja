"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { FXAAPass } from "three/addons/postprocessing/FXAAPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { shared } from "./atmosphere";
import { BLOOM_THRESHOLD, GRADE } from "./moods";

/** Bloom is blurry by nature, so it runs at half size to stay cheap on laptops. */
class HalfSizeBloom extends UnrealBloomPass {
  override setSize(width: number, height: number) {
    super.setSize(width / 2, height / 2);
  }
}

// ACES tone mapping, then the colour grade, then sRGB. It writes to a texture for the edge
// smoothing pass, where three does not tone map by itself, so the steps are called here.
const finish = {
  name: "FinishShader",
  uniforms: {
    tDiffuse: { value: null },
    toneMappingExposure: { value: 1 },
    uSplit: { value: GRADE.split },
    uSaturation: { value: GRADE.saturation },
    uVignette: { value: GRADE.vignette },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    #include <tonemapping_pars_fragment>
    uniform sampler2D tDiffuse;
    uniform float uSplit, uSaturation, uVignette;
    varying vec2 vUv;
    void main() {
      vec3 color = ACESFilmicToneMapping(texture2D(tDiffuse, vUv).rgb);
      float light = dot(color, vec3(0.2126, 0.7152, 0.0722));
      // Shadows lean blue-teal, highlights lean amber.
      color *= mix(vec3(1.0), vec3(0.86, 0.99, 1.16), (1.0 - smoothstep(0.0, 0.3, light)) * uSplit);
      color *= mix(vec3(1.0), vec3(1.05, 1.0, 0.92), smoothstep(0.35, 0.9, light) * uSplit);
      color = max(mix(vec3(light), color, uSaturation), 0.0);
      vec2 corner = vUv - 0.5;
      color *= 1.0 - uVignette * smoothstep(0.12, 0.5, dot(corner, corner));
      gl_FragColor = sRGBTransferOETF(vec4(color, 1.0));
      // A hint of noise hides banding in the sky gradient.
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    }
  `,
};

const SLOW_FRAME = 1 / 42;
const PATIENCE = 90; // slow frames in a row before the resolution drops

export function Effects() {
  const { gl, scene, camera, size, viewport, setDpr } = useThree();
  const slow = useRef(0);
  const { composer, bloom, exposure, dispose } = useMemo(() => {
    // Packed floats keep lamps brighter than white at half the memory traffic of half floats.
    // Multisampling such a target took about half of the frame time on integrated graphics,
    // so FXAA smooths the edges at the end instead.
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat });
    const chain = new EffectComposer(gl, target);
    const glow = new HalfSizeBloom(new THREE.Vector2(1, 1), 0, 0.45, BLOOM_THRESHOLD);
    const grade = new ShaderPass(finish);
    const smooth = new FXAAPass();
    chain.addPass(new RenderPass(scene, camera));
    chain.addPass(glow);
    chain.addPass(grade);
    chain.addPass(smooth);
    return {
      composer: chain,
      bloom: glow,
      exposure: grade.material.uniforms.toneMappingExposure,
      dispose: () => {
        glow.dispose();
        grade.dispose();
        smooth.dispose();
        chain.dispose();
      },
    };
  }, [gl, scene, camera]);

  useEffect(() => dispose, [dispose]);
  useEffect(() => {
    composer.setPixelRatio(viewport.dpr);
    composer.setSize(size.width, size.height);
  }, [composer, size, viewport.dpr]);

  // Priority 1 replaces fiber's own render call.
  useFrame((_, delta) => {
    bloom.strength = shared.uBloom.value;
    if (exposure) exposure.value = gl.toneMappingExposure;
    composer.render(delta);
    // On weak devices, step the resolution down instead of dropping frames. Very long gaps mean
    // the tab was throttled, not that the device is slow.
    if (delta > 0.2) return;
    slow.current = delta > SLOW_FRAME ? slow.current + 1 : Math.max(0, slow.current - 2);
    if (slow.current > PATIENCE && viewport.dpr > 0.75) {
      slow.current = 0;
      setDpr(Math.max(0.75, viewport.dpr * 0.8));
    }
  }, 1);
  return null;
}
