/**
 * The mood board of the whole scene. Every look-related number lives here.
 *
 * Quick switch: set MOOD to "afternoon", "golden" or "twilight" to keep one mood for the whole
 * trip, or leave it at "journey" to follow TIMELINE while scrolling.
 * To preview without editing, open the site with ?mood=afternoon, ?mood=golden or ?mood=twilight.
 */
export interface Mood {
  /** Sky, from straight up to the horizon. These hex values are what you see on screen. */
  zenith: string;
  upper: string;
  mid: string;
  horizon: string;
  /** Horizon right under the sun, and the horizon opposite the sun. */
  glow: string;
  opposite: string;

  /** Clouds: sunlit edges, body, and the shade underneath. */
  cloudLit: string;
  cloudBody: string;
  cloudShade: string;

  /** Sun height above the horizon in degrees. Lower = longer shadows. */
  sunElevation: number;
  sunColor: string;
  sunPower: number;

  /** Fill light that colours the shadows: from the sky above and from the ground below. */
  skyLight: string;
  groundLight: string;
  skyPower: number;

  /** Distance haze. 0.003 = clear air, 0.010 = thick mist. */
  fogDensity: number;
  /** Camera exposure before ACES tone mapping. 1 = neutral. */
  exposure: number;
  /** Strength of the glow around lamps, the sun and sharp glints. 0 = off. */
  bloom: number;
  /** Headlights, taillights and cabin lights. 0 = off, 1 = fully on. */
  lamps: number;
  /** Brightness of the dust floating in the sunlight. */
  dust: number;
}

export const MOODS = {
  /** Crisp blue afternoon with white clouds. */
  afternoon: {
    zenith: "#0f55b8",
    upper: "#2f86dc",
    mid: "#8fd3f2",
    horizon: "#dff1f4",
    glow: "#fff0cc",
    opposite: "#cfe6f0",
    cloudLit: "#fffdf6",
    cloudBody: "#d8e8f4",
    cloudShade: "#8fb2dc",
    sunElevation: 42,
    sunColor: "#fff0d2",
    sunPower: 4,
    skyLight: "#8fb8ee",
    groundLight: "#6a6a72",
    skyPower: 3,
    fogDensity: 0.0045,
    exposure: 1,
    bloom: 0.2,
    lamps: 0.1,
    dust: 0.4,
  },
  /** Golden hour: low amber sun, periwinkle shadows. */
  golden: {
    zenith: "#1c4fa8",
    upper: "#3d8bd8",
    mid: "#93d0ea",
    horizon: "#ffd3a3",
    glow: "#ff9f62",
    opposite: "#f6c6b8",
    cloudLit: "#fff0d6",
    cloudBody: "#f5cdb9",
    cloudShade: "#a3a8d8",
    sunElevation: 15,
    sunColor: "#ffbe7b",
    sunPower: 5,
    skyLight: "#6b8fd4",
    groundLight: "#3b3556",
    skyPower: 3.4,
    fogDensity: 0.0045,
    exposure: 1.05,
    bloom: 0.32,
    lamps: 0.45,
    dust: 1,
  },
  /** Magic hour: the sun touches the sea, lamps take over. */
  twilight: {
    zenith: "#16235c",
    upper: "#4f6abb",
    mid: "#9c97d4",
    horizon: "#ff9f78",
    glow: "#ff7048",
    opposite: "#8d7cb8",
    cloudLit: "#ffb083",
    cloudBody: "#b86f92",
    cloudShade: "#4b4a8c",
    sunElevation: 6,
    sunColor: "#ff9a5c",
    sunPower: 4,
    skyLight: "#6b7fd4",
    groundLight: "#3b3556",
    skyPower: 3.4,
    fogDensity: 0.0055,
    exposure: 1.05,
    bloom: 0.42,
    lamps: 1,
    dust: 0.7,
  },
} as const satisfies Record<string, Mood>;

export type MoodName = keyof typeof MOODS;

export const MOOD: MoodName | "journey" = "journey";

/** Which mood is active at which point of the trip (0 = departure, 1 = arrival). */
export const TIMELINE: readonly { t: number; mood: MoodName }[] = [
  { t: 0, mood: "golden" },
  { t: 0.62, mood: "golden" },
  { t: 1, mood: "twilight" },
];

/**
 * Compass direction of the sun along the trip, in degrees: 0 = right of the road, 90 = behind
 * the bus, 180 = left. It swings with the camera so the side being filmed catches the light,
 * until the last shot looks straight into the sunset.
 */
export const SUN_PATH: readonly { t: number; azimuth: number }[] = [
  { t: 0, azimuth: 128 },
  { t: 0.33, azimuth: 108 },
  { t: 0.67, azimuth: 55 },
  { t: 1, azimuth: 4 },
];

/** Final colour grade: how far shadows lean teal and highlights lean amber. 0 = off. */
export const GRADE = { split: 0.4, saturation: 1.06, vignette: 0.2 } as const;

/** Only pixels brighter than this glow. The sky stays below it, lamps and the sun exceed it. */
export const BLOOM_THRESHOLD = 2.2;
