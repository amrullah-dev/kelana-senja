import * as THREE from "three";
import { lerp } from "@/lib/landscape";
import { MOOD, MOODS, SUN_PATH, TIMELINE, type Mood, type MoodName } from "./moods";

const SKY_COLORS = ["zenith", "upper", "mid", "horizon", "glow", "opposite", "cloudLit", "cloudBody", "cloudShade"] as const;
const LIGHT_COLORS = ["sunColor", "skyLight", "groundLight"] as const;
const NUMBERS = ["sunElevation", "sunPower", "skyPower", "fogDensity", "exposure", "bloom", "lamps", "dust"] as const;

type ColorKey = (typeof SKY_COLORS)[number] | (typeof LIGHT_COLORS)[number];
type Look = Record<ColorKey, THREE.Color> & Record<(typeof NUMBERS)[number], number>;

// The matrices of three's ACESFilmicToneMapping, inverted.
const FROM_ACES_OUTPUT = new THREE.Matrix3()
  .set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602)
  .invert();
const FROM_ACES_INPUT = new THREE.Matrix3()
  .set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777)
  .invert();

/** Finds the scene colour that ACES turns into `hex`, so sky colours can be picked by eye. */
function beforeToneMapping(hex: string, exposure: number): THREE.Color {
  const color = new THREE.Color(hex);
  const v = new THREE.Vector3(color.r, color.g, color.b);
  // ACES never reaches pure white; scale instead of clipping, so pale tones keep their hue.
  v.multiplyScalar(Math.min(1, 0.86 / Math.max(v.x, v.y, v.z))).applyMatrix3(FROM_ACES_OUTPUT);
  const undo = (y: number) => {
    const a = 1 - 0.983729 * y;
    const b = 0.0245786 - 0.432951 * y;
    const c = -(0.000090537 + 0.238081 * y);
    return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  };
  v.set(undo(v.x), undo(v.y), undo(v.z)).applyMatrix3(FROM_ACES_INPUT).multiplyScalar(0.6 / exposure);
  return color.setRGB(Math.max(v.x, 0), Math.max(v.y, 0), Math.max(v.z, 0));
}

function lookOf(mood: Mood): Look {
  const colors = [
    ...SKY_COLORS.map((key) => [key, beforeToneMapping(mood[key], mood.exposure)] as const),
    ...LIGHT_COLORS.map((key) => [key, new THREE.Color(mood[key])] as const),
  ];
  const numbers = NUMBERS.map((key) => [key, mood[key]] as const);
  return Object.fromEntries([...colors, ...numbers]) as Look;
}

function chosenMood(): MoodName | "journey" {
  const asked = new URLSearchParams(window.location.search).get("mood");
  return asked && Object.hasOwn(MOODS, asked) ? (asked as MoodName) : MOOD;
}

/** Blended look of the current frame. */
const now = lookOf(MOODS.golden);

const color = (key: ColorKey) => ({ value: now[key] });

/** Uniforms shared by every custom shader; mutated once per frame. */
export const shared = {
  uTime: { value: 0 },
  uClouds: { value: null as THREE.Texture | null },
  uZenith: color("zenith"),
  uUpper: color("upper"),
  uMid: color("mid"),
  uHorizon: color("horizon"),
  uGlow: color("glow"),
  uOpposite: color("opposite"),
  uCloudLit: color("cloudLit"),
  uCloudBody: color("cloudBody"),
  uCloudShade: color("cloudShade"),
  uSunColor: color("sunColor"),
  uSunDir: { value: new THREE.Vector3(1, 0.2, 0) },
  uHaze: { value: new THREE.Color() },
  uFog: { value: 0.006 },
  uLamps: { value: 0 },
  uDust: { value: 1 },
  uBloom: { value: 0 },
};

/** Finds the two entries around `t` and how far `t` lies between them. */
function between<T extends { t: number }>(track: readonly T[], t: number): [T, T, number] | null {
  const next = Math.max(1, track.findIndex((entry) => entry.t >= t));
  const a = track[next - 1];
  const b = track[next];
  return a && b ? [a, b, THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1)] : null;
}

const DEGREE = Math.PI / 180;
const LIGHT_DISTANCE = 70;

export interface Rig {
  sun: THREE.DirectionalLight;
  sky: THREE.HemisphereLight;
  fog: THREE.FogExp2;
  renderer: THREE.WebGLRenderer;
  /** What the camera follows; the shadow area travels with it. */
  subject: THREE.Vector3;
  /** Direction the camera looks in, used to match the fog to the horizon behind it. */
  view: THREE.Vector3;
}

export function createAtmosphere(): (t: number, rig: Rig) => void {
  const chosen = chosenMood();
  const looks = Object.fromEntries(Object.entries(MOODS).map(([name, mood]) => [name, lookOf(mood)])) as Record<MoodName, Look>;
  const track = chosen === "journey" ? TIMELINE : [{ t: 0, mood: chosen }, { t: 1, mood: chosen }];

  return (t, { sun, sky, fog, renderer, subject, view }) => {
    const moods = between(track, t);
    const path = between(SUN_PATH, t);
    if (!moods || !path) return;
    const a = looks[moods[0].mood];
    const b = looks[moods[1].mood];
    for (const key of [...SKY_COLORS, ...LIGHT_COLORS]) now[key].lerpColors(a[key], b[key], moods[2]);
    for (const key of NUMBERS) now[key] = lerp(a[key], b[key], moods[2]);

    const azimuth = lerp(path[0].azimuth, path[1].azimuth, path[2]) * DEGREE;
    const aim = (elevation: number, out: THREE.Vector3) =>
      out.set(Math.cos(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.sin(azimuth) * Math.cos(elevation));
    aim(now.sunElevation * DEGREE, shared.uSunDir.value);

    // The light never drops below 11 degrees, otherwise shadows stretch out of the shadow map.
    aim(Math.max(now.sunElevation, 11) * DEGREE, sun.position).multiplyScalar(LIGHT_DISTANCE).add(subject);
    sun.target.position.copy(subject);
    sun.target.updateMatrixWorld();
    sun.color.copy(now.sunColor);
    sun.intensity = now.sunPower;
    sky.color.copy(now.skyLight);
    sky.groundColor.copy(now.groundLight);
    sky.intensity = now.skyPower;

    // Haze takes the colour of the horizon the camera looks at: amber near the sun, rosy opposite.
    const towardSun = 0.5 + 0.5 * (view.x * Math.cos(azimuth) + view.z * Math.sin(azimuth));
    shared.uHaze.value.lerpColors(now.opposite, now.horizon, THREE.MathUtils.smoothstep(towardSun, 0.15, 0.75));
    fog.color.copy(shared.uHaze.value);
    fog.density = now.fogDensity;
    shared.uFog.value = now.fogDensity;
    shared.uLamps.value = now.lamps;
    shared.uDust.value = now.dust;
    shared.uBloom.value = now.bloom;
    renderer.toneMappingExposure = now.exposure;
  };
}
