import * as THREE from "three";
import { company } from "@/content/travel";

/** Bus dimensions in metres. `ahead` runs from the rear (-) to the front (+). */
export const HALF_LENGTH = 5.85;
export const HEIGHT = 3.75;
export const FRONT_AXLE = 2.95;
export const REAR_AXLE = -3.15;
export const WHEEL_RADIUS = 0.53;

/** Livery: white body, blue tail, yellow accents. */
export const WHITE = "#f1f4fa";
const SILVER_SHADE = "#aeb8d0";
const TINT = "#1b2136";
const LINE = "#4a5068";
export const YELLOW = "#f7b51d";
export const BLUE = "#1c5cc0";
const YELLOW_SHADE = "#cf8a12";
const SKY_BLUE = "#55a5e8";
const NAVY = "#123a86";
/** Stripes from front to back; everything behind the last one is solid blue. */
const RIBBONS = [YELLOW, SKY_BLUE, BLUE, NAVY, YELLOW] as const;

type G = CanvasRenderingContext2D;
type Point = readonly [number, number];

function makeCanvas(width: number, height: number): [HTMLCanvasElement, G | null] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext("2d")];
}

export function paintTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

function polygon(g: G, points: readonly Point[]) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

/** What sits behind the glass: a dim cabin with warm ceiling light. The sky is mirrored live by `withSky`. */
function paintGlass(g: G, x: number, y: number, width: number, height: number) {
  const cabin = g.createLinearGradient(0, y, 0, y + height);
  cabin.addColorStop(0, "#8a6242");
  cabin.addColorStop(0.16, "#5b4338");
  cabin.addColorStop(0.55, "#33293a");
  cabin.addColorStop(1, "#1b1a2c");
  g.fillStyle = cabin;
  g.fillRect(x, y, width, height);
}

/** A seated passenger seen through tinted glass; `size` is the head height. */
function paintPassenger(g: G, x: number, y: number, size: number, hair: string, shirt: string, facing: number) {
  g.fillStyle = shirt;
  g.beginPath();
  g.ellipse(x, y + size * 1.35, size * 0.75, size * 0.8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#d9a98f";
  g.beginPath();
  g.ellipse(x + facing * size * 0.08, y + size * 0.05, size * 0.34, size * 0.46, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = hair;
  g.beginPath();
  g.ellipse(x - facing * size * 0.1, y - size * 0.12, size * 0.42, size * 0.46, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#d9a98f";
  g.beginPath();
  g.ellipse(x + facing * size * 0.2, y + size * 0.12, size * 0.2, size * 0.3, 0, 0, Math.PI * 2);
  g.fill();
}

interface Fonts {
  display: string;
  livery: string;
}

const PX = 230; // pixels per metre on the side paint

/** Paints one side of the bus. `kerb` is the left side, which has the passenger door. */
function drawSide(g: G, kerb: boolean, fonts: Fonts) {
  const W = HALF_LENGTH * 2 * PX;
  const H = HEIGHT * PX;
  // Metres to pixels. The kerb side shows the front on the left, the other side on the right.
  const X = (ahead: number) => (kerb ? HALF_LENGTH - ahead : HALF_LENGTH + ahead) * PX;
  const Y = (up: number) => H - up * PX;
  const P = (ahead: number, up: number): Point => [X(ahead), Y(up)];
  const area = (points: readonly Point[]) => polygon(g, points.map(([a, u]) => P(a, u)));
  const forward = kerb ? -1 : 1;

  const paint = g.createLinearGradient(0, Y(2.1), 0, Y(0.35));
  paint.addColorStop(0, "#f7f9fd");
  paint.addColorStop(0.5, WHITE);
  paint.addColorStop(0.8, "#cdd5e4");
  paint.addColorStop(1, SILVER_SHADE);
  g.fillStyle = paint;
  g.fillRect(0, 0, W, H);

  // Ribbons: fall from the rear windows, then sweep forward along the skirt.
  const edges = [[-3.05, -0.55], [-3.45, -0.95], [-3.95, -1.5], [-4.45, -2.15], [-4.95, -2.95], [-5.3, -3.9]] as const;
  g.beginPath();
  g.moveTo(...P(-5.2, 2.12));
  g.bezierCurveTo(...P(-5.2, 1.45), ...P(-4.3, 0.85), ...P(-3.8, 0.38));
  g.lineTo(...P(-6, 0.38));
  g.lineTo(...P(-6, 2.12));
  g.closePath();
  g.fillStyle = BLUE;
  g.fill();
  RIBBONS.forEach((color, i) => {
    const a = edges[i];
    const b = edges[i + 1];
    if (!a || !b) return;
    g.beginPath();
    g.moveTo(...P(a[0], 2.12));
    g.bezierCurveTo(...P(a[0], 1.45), ...P(a[0] + 0.9, 0.85), ...P(a[1], 0.38));
    g.lineTo(...P(b[1], 0.38));
    g.bezierCurveTo(...P(b[0] + 0.9, 0.85), ...P(b[0], 1.45), ...P(b[0], 2.12));
    g.closePath();
    const tone = g.createLinearGradient(0, Y(2.1), 0, Y(0.38));
    tone.addColorStop(0, color);
    tone.addColorStop(1, new THREE.Color(color).multiplyScalar(0.72).getStyle());
    g.fillStyle = tone;
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = "rgba(255,255,255,0.85)";
    g.stroke();
  });

  // Window band with passengers behind tinted glass
  g.save();
  area([[-5.62, 2.08], [5.3, 2.08], [5.3, 3.28], [-5.55, 3.28]]);
  g.clip();
  paintGlass(g, 0, Y(3.28), W, 1.2 * PX);
  const seats = [-4.6, -3.7, -2.75, -1.9, -0.95, -0.1, 0.85, 1.7];
  const hair = ["#2c2233", "#4a2f2a", "#d88ba4", "#1f2742", "#6a4632", "#2c2233", "#5b6fa8", "#3a2a2c"];
  const shirts = ["#e2e6ee", "#c9524f", "#f0e3cf", "#4f8f8a", "#e7b14a", "#6b79b8", "#e2e6ee", "#8a4f7d"];
  seats.forEach((ahead, i) => {
    g.fillStyle = "#2b2338";
    g.beginPath();
    g.roundRect(X(ahead) - 0.27 * PX, Y(2.72), 0.54 * PX, 0.7 * PX, 0.1 * PX);
    g.fill();
    if (i !== 3 && i !== 6) {
      paintPassenger(g, X(ahead + 0.08), Y(2.62), 0.31 * PX, hair[i] ?? TINT, shirts[i] ?? WHITE, forward);
    }
  });
  // The tint sits on top, so people stay part of the reflection.
  g.fillStyle = "rgba(34,26,42,0.74)";
  g.fillRect(0, Y(3.28), W, 1.2 * PX);
  g.restore();

  g.fillStyle = TINT;
  for (const ahead of [-4.15, -2.32, -0.52, 1.28, 2.75]) g.fillRect(X(ahead) - 0.04 * PX, Y(3.28), 0.08 * PX, 1.2 * PX);
  g.fillRect(0, Y(2.13), W, 0.05 * PX);

  // Dark shoulder that runs from the windows down to the front
  g.beginPath();
  g.moveTo(...P(3.0, 2.12));
  g.bezierCurveTo(...P(3.5, 1.75), ...P(3.95, 1.35), ...P(4.75, 1.16));
  g.lineTo(...P(5.9, 1.08));
  g.lineTo(...P(5.9, 3.75));
  g.lineTo(...P(5.05, 3.4));
  g.lineTo(...P(5.05, 2.12));
  g.closePath();
  g.fillStyle = TINT;
  g.fill();

  if (kerb) {
    // Passenger door: glass above, silver below
    g.save();
    area([[4.02, 1.45], [4.98, 1.2], [4.98, 2.4], [4.02, 2.4]]);
    g.clip();
    paintGlass(g, X(5), Y(2.4), PX, 1.25 * PX);
    g.restore();
    g.lineWidth = 7;
    g.strokeStyle = TINT;
    area([[3.96, 0.44], [5.04, 0.44], [5.04, 2.47], [3.96, 2.47]]);
    g.stroke();
  } else {
    // Driver window
    g.save();
    area([[3.7, 1.72], [4.95, 1.42], [4.95, 2.45], [3.7, 2.45]]);
    g.clip();
    paintGlass(g, X(3.7), Y(2.45), 1.3 * PX, 1.05 * PX);
    paintPassenger(g, X(4.35), Y(2.12), 0.32 * PX, "#24335c", "#e8ecf4", forward);
    g.restore();
  }

  // Yellow roof line that ends in the hanging blade
  const gold = g.createLinearGradient(0, Y(3.5), 0, Y(3.22));
  gold.addColorStop(0, "#ffd25a");
  gold.addColorStop(0.5, YELLOW);
  gold.addColorStop(1, YELLOW_SHADE);
  g.fillStyle = gold;
  area([[-5.8, 3.2], [2.35, 3.26], [3.0, 3.52], [3.05, 3.44], [2.6, 3.5], [-5.7, 3.4]]);
  g.fill();
  area([[2.1, 3.2], [2.62, 3.2], [2.86, 2.86], [2.42, 2.26], [2.2, 2.26], [2.4, 2.84]]);
  g.fillStyle = YELLOW;
  g.fill();
  area([[2.4, 2.84], [2.86, 2.86], [2.42, 2.26], [2.2, 2.26]]);
  g.fillStyle = YELLOW_SHADE;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = "#7a520f";
  area([[2.1, 3.2], [2.62, 3.2], [2.86, 2.86], [2.42, 2.26], [2.2, 2.26], [2.4, 2.84]]);
  g.stroke();

  // Panel gaps, luggage doors, vents, markers
  g.lineWidth = 3;
  g.strokeStyle = LINE;
  g.globalAlpha = 0.75;
  g.beginPath();
  g.moveTo(...P(-5.8, 1.3));
  g.lineTo(...P(3.9, 1.3));
  for (const ahead of [-4.3, -1.75, -0.75, 0.35, 1.45, 2.05]) {
    g.moveTo(...P(ahead, 1.3));
    g.lineTo(...P(ahead, 0.4));
  }
  g.stroke();
  for (let i = 0; i < 9; i++) g.strokeRect(X(-5.2) - 0.2 * PX, Y(1.15 - i * 0.06), 0.4 * PX, 1);
  g.globalAlpha = 1;
  g.fillStyle = SILVER_SHADE;
  for (const ahead of [-1.25, -0.2, 0.9]) {
    g.beginPath();
    g.arc(X(ahead), Y(0.86), 0.055 * PX, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  g.fillStyle = "#f28a2e";
  for (const ahead of [-4.35, 2.15]) g.fillRect(X(ahead) - 0.08 * PX, Y(1.16), 0.16 * PX, 0.07 * PX);

  // Light catching the shoulder line, and bounce shade under it
  g.fillStyle = "rgba(255,255,255,0.9)";
  g.fillRect(0, Y(2.075), kerb ? W : W, 5);

  // Wheel arches
  for (const axle of [FRONT_AXLE, REAR_AXLE]) {
    g.beginPath();
    g.arc(X(axle), Y(WHEEL_RADIUS), 0.67 * PX, Math.PI, 0);
    g.lineTo(X(axle) + 0.67 * PX, H);
    g.lineTo(X(axle) - 0.67 * PX, H);
    g.closePath();
    g.fillStyle = "#12141f";
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = "#8f99b3";
    g.stroke();
  }

  // Lettering
  g.save();
  g.translate(...P(0.4, 1.74));
  g.scale(0.78, 1);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  let size = 0.56 * PX;
  g.font = `800 ${size}px ${fonts.livery}`;
  size *= Math.min(1, (3.4 * PX) / (g.measureText(company.name).width * 0.78));
  g.font = `800 ${size}px ${fonts.livery}`;
  g.lineWidth = 16;
  g.strokeStyle = "#ffffff";
  g.strokeText(company.name, 0, 0);
  g.fillStyle = "#14121c";
  g.fillText(company.name, 0, 0);
  g.restore();
  g.font = `600 ${0.145 * PX}px ${fonts.livery}`;
  g.textAlign = "center";
  g.fillStyle = "#2a2d40";
  g.fillText(company.busSign, X(2.95), Y(1.36));
}

const FRONT_PX = 420;
export const FRONT = { width: 2.46, low: 0.4, high: 2.5 } as const;
export const UPPER_GLASS = { width: 2.3, low: 2.62, high: 3.56 } as const;

/** Metres to pixels on the front panel. */
const frontX = (m: number) => m * FRONT_PX;
const frontY = (up: number) => (FRONT.high - up) * FRONT_PX;
/** Lamp centres, measured from the middle of the nose: [side offset, height, radius]. */
const HEADLIGHTS = [[0.8, 0.915, 0.075], [1.02, 0.915, 0.075]] as const;
const FOG_LAMP = [0.97, 0.59, 0.05] as const;

function windshieldPath(g: G) {
  const W = FRONT.width * FRONT_PX;
  g.beginPath();
  g.moveTo(frontX(0.12), frontY(2.46));
  g.lineTo(W - frontX(0.12), frontY(2.46));
  g.quadraticCurveTo(W - frontX(0.03), frontY(1.9), W - frontX(0.14), frontY(1.32));
  g.quadraticCurveTo(W / 2, frontY(1.16), frontX(0.14), frontY(1.32));
  g.quadraticCurveTo(frontX(0.03), frontY(1.9), frontX(0.12), frontY(2.46));
}

function drawFront(g: G) {
  const W = FRONT.width * FRONT_PX;
  const H = (FRONT.high - FRONT.low) * FRONT_PX;
  const c = W / 2;
  const Y = frontY;
  const M = frontX;

  const paint = g.createLinearGradient(0, Y(1.1), 0, H);
  paint.addColorStop(0, "#f5f8fd");
  paint.addColorStop(0.55, "#d6ddea");
  paint.addColorStop(1, "#9da8c4");
  g.fillStyle = paint;
  g.fillRect(0, 0, W, H);

  // Black mask around the windshield
  g.fillStyle = "#161a2a";
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(W, 0);
  g.lineTo(W, Y(1.18));
  g.quadraticCurveTo(c + M(0.7), Y(0.86), c, Y(0.84));
  g.quadraticCurveTo(c - M(0.7), Y(0.86), 0, Y(1.18));
  g.fill();

  // Windshield: cabin, driver, sky reflection
  g.save();
  windshieldPath(g);
  g.clip();
  const cabin = g.createLinearGradient(0, Y(2.46), 0, Y(1.2));
  cabin.addColorStop(0, "#7d5a40");
  cabin.addColorStop(0.3, "#4b3a3c");
  cabin.addColorStop(0.75, "#2f2839");
  cabin.addColorStop(1, "#191a2b");
  g.fillStyle = cabin;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(30,38,62,0.55)";
  for (const x of [0.5, 0.95, 1.4]) {
    g.beginPath();
    g.roundRect(M(x), Y(2.0), M(0.34), M(0.5), M(0.08));
    g.fill();
  }
  // The driver sits on the right, seen on the left from the front.
  const dx = M(0.6);
  const dy = Y(1.88);
  g.fillStyle = "#eef1f7";
  g.beginPath();
  g.ellipse(dx, dy + M(0.42), M(0.25), M(0.28), 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#24335c";
  polygon(g, [[dx - M(0.025), dy + M(0.17)], [dx + M(0.025), dy + M(0.17)], [dx + M(0.035), dy + M(0.42)], [dx - M(0.035), dy + M(0.42)]]);
  g.fill();
  g.fillStyle = "#e9b99c";
  g.beginPath();
  g.ellipse(dx, dy, M(0.105), M(0.14), 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#2a2230";
  for (const side of [-1, 1]) {
    g.fillRect(dx + side * M(0.045) - M(0.02), dy - M(0.012), M(0.04), M(0.022));
    g.beginPath();
    g.ellipse(dx + side * M(0.105), dy - M(0.03), M(0.02), M(0.07), 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#24335c";
  g.beginPath();
  g.ellipse(dx, dy - M(0.105), M(0.14), M(0.075), 0, Math.PI, 0);
  g.lineTo(dx + M(0.13), dy - M(0.06));
  g.lineTo(dx - M(0.13), dy - M(0.06));
  g.fill();
  g.fillStyle = "rgba(28,26,48,0.45)";
  g.fillRect(0, 0, W, H);
  // Dashboard and wheel
  g.fillStyle = "#1a2036";
  g.beginPath();
  g.moveTo(0, Y(1.46));
  g.quadraticCurveTo(c, Y(1.58), W, Y(1.46));
  g.lineTo(W, Y(1.1));
  g.lineTo(0, Y(1.1));
  g.fill();
  g.lineWidth = M(0.028);
  g.strokeStyle = "#11141f";
  g.beginPath();
  g.ellipse(dx, Y(1.5), M(0.22), M(0.1), 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();

  // Wipers
  g.lineWidth = M(0.016);
  g.strokeStyle = "#0c0e17";
  for (const [x1, x2] of [[0.7, 1.2], [1.45, 1.98]] as const) {
    g.beginPath();
    g.moveTo(M(x1), Y(1.14));
    g.lineTo(M(x2), Y(1.42));
    g.stroke();
  }

  // Headlights: swept housings with twin lamps
  for (const side of [-1, 1]) {
    const S = (m: number) => c + side * M(m);
    g.beginPath();
    g.moveTo(S(1.2), Y(1.1));
    g.quadraticCurveTo(S(0.85), Y(1.02), S(0.56), Y(0.9));
    g.quadraticCurveTo(S(0.66), Y(0.78), S(0.86), Y(0.78));
    g.quadraticCurveTo(S(1.1), Y(0.82), S(1.2), Y(0.92));
    g.closePath();
    g.fillStyle = "#39435e";
    g.fill();
    g.lineWidth = M(0.014);
    g.strokeStyle = "#f8fbff";
    g.stroke();
    for (const [x] of HEADLIGHTS) {
      const glow = g.createRadialGradient(S(x), Y(0.915), 2, S(x), Y(0.915), M(0.085));
      glow.addColorStop(0, "#fff8ea");
      glow.addColorStop(0.55, "#ffdfa8");
      glow.addColorStop(1, "#b98a56");
      g.fillStyle = glow;
      g.beginPath();
      g.arc(S(x), Y(0.915), M(0.075), 0, Math.PI * 2);
      g.fill();
    }
    // Fog lamp pocket
    polygon(g, [[S(1.16), Y(0.68)], [S(0.82), Y(0.66)], [S(0.76), Y(0.52)], [S(1.1), Y(0.5)]]);
    g.fillStyle = "#20253a";
    g.fill();
    g.fillStyle = "#ffe0ad";
    g.beginPath();
    g.arc(S(0.97), Y(0.59), M(0.05), 0, Math.PI * 2);
    g.fill();
  }
  g.lineWidth = M(0.01);
  g.strokeStyle = LINE;
  g.beginPath();
  g.moveTo(M(0.3), Y(0.76));
  g.quadraticCurveTo(c, Y(0.68), W - M(0.3), Y(0.76));
  g.stroke();
  g.fillStyle = YELLOW;
  g.fillRect(c - M(0.23), Y(0.66), M(0.46), M(0.14));
  g.strokeStyle = "#6e4a0c";
  g.strokeRect(c - M(0.23), Y(0.66), M(0.46), M(0.14));
}

function drawUpperGlass(g: G, fonts: Fonts) {
  const W = UPPER_GLASS.width * FRONT_PX;
  const H = (UPPER_GLASS.high - UPPER_GLASS.low) * FRONT_PX;
  g.fillStyle = "#161a2a";
  g.fillRect(0, 0, W, H);
  g.save();
  g.beginPath();
  g.roundRect(W * 0.03, H * 0.05, W * 0.94, H * 0.9, H * 0.14);
  g.clip();
  paintGlass(g, 0, 0, W, H);
  g.restore();
  g.fillStyle = "#fff6e6";
  writeSign(g, fonts);
}

function writeSign(g: G, fonts: Fonts) {
  const H = (UPPER_GLASS.high - UPPER_GLASS.low) * FRONT_PX;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `800 ${H * 0.2}px ${fonts.display}`;
  g.fillText(company.busSign, (UPPER_GLASS.width * FRONT_PX) / 2, H * 0.3);
}

/** Rows of red LEDs: [top, height] as a fraction of the rear panel. */
const TAIL_LEDS = [[0.607, 0.022], [0.638, 0.022], [0.669, 0.022], [0.7, 0.022]] as const;

function rearWindowPath(g: G) {
  const W = FRONT.width * FRONT_PX;
  const H = 3 * FRONT_PX;
  g.beginPath();
  g.roundRect(W * 0.07, H * 0.06, W * 0.86, H * 0.34, 50);
}

function drawRear(g: G) {
  const W = FRONT.width * FRONT_PX;
  const H = (3.4 - 0.4) * FRONT_PX;
  const paint = g.createLinearGradient(0, 0, 0, H);
  // White around the window, blue below it, level with the blue tail on the sides.
  paint.addColorStop(0, WHITE);
  paint.addColorStop(0.42, "#dfe5f0");
  paint.addColorStop(0.421, BLUE);
  paint.addColorStop(1, NAVY);
  g.fillStyle = paint;
  g.fillRect(0, 0, W, H);
  g.save();
  rearWindowPath(g);
  g.clip();
  paintGlass(g, 0, H * 0.06, W, H * 0.34);
  g.restore();
  g.fillStyle = YELLOW;
  g.fillRect(0, H * 0.455, W, H * 0.045);
  g.fillStyle = SKY_BLUE;
  g.fillRect(0, H * 0.515, W, H * 0.02);
  for (const x of [0.03, 0.87]) {
    g.fillStyle = "#3a0d18";
    g.fillRect(W * x, H * 0.6, W * 0.1, H * 0.13);
    g.fillStyle = "#d80d12";
    for (const [top, height] of TAIL_LEDS) g.fillRect(W * (x + 0.008), H * top, W * 0.084, H * height);
    g.fillStyle = "#f28a2e";
    g.fillRect(W * x, H * 0.735, W * 0.1, H * 0.045);
  }
  g.strokeStyle = "#0c2a63";
  g.lineWidth = 4;
  g.strokeRect(W * 0.18, H * 0.6, W * 0.64, H * 0.24);
  for (let i = 1; i < 8; i++) g.strokeRect(W * 0.24, H * (0.62 + i * 0.022), W * 0.52, 1);
  g.fillStyle = YELLOW;
  g.fillRect(W * 0.41, H * 0.88, W * 0.18, H * 0.05);
}

function drawVisor(g: G, fonts: Fonts) {
  const gold = g.createLinearGradient(0, 0, 0, 160);
  gold.addColorStop(0, "#ffd663");
  gold.addColorStop(0.5, YELLOW);
  gold.addColorStop(1, YELLOW_SHADE);
  g.fillStyle = gold;
  g.fillRect(0, 0, 1024, 160);
  g.fillStyle = "rgba(255,255,255,0.75)";
  g.fillRect(0, 14, 1024, 6);
  g.font = `800 78px ${fonts.livery}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#2b1c08";
  g.fillText(company.name, 512, 88);
}

const GLASS = "#ff0000";
const LAMP = "#00ff00";
const NEITHER = "#000000";

/** Guides for `withSky`: red where the panel is glass, green where it is a lamp. */
function guideSide(g: G, kerb: boolean) {
  const area = (points: readonly Point[], color: string) => {
    polygon(g, points.map(([ahead, up]) => [(kerb ? HALF_LENGTH - ahead : HALF_LENGTH + ahead) * PX, (HEIGHT - up) * PX]));
    g.fillStyle = color;
    g.fill();
  };
  area([[-5.62, 2.13], [3.0, 2.13], [3.6, 1.72], [5.05, 1.72], [5.05, 3.26], [-5.55, 3.22]], GLASS);
  if (kerb) area([[4.02, 1.45], [4.98, 1.2], [4.98, 2.4], [4.02, 2.4]], GLASS);
  else area([[3.7, 1.72], [4.95, 1.42], [4.95, 2.45], [3.7, 2.45]], GLASS);
  // Pillars and the yellow blade stay solid.
  for (const ahead of [-4.15, -2.32, -0.52, 1.28, 2.75]) {
    area([[ahead - 0.04, 2.1], [ahead + 0.04, 2.1], [ahead + 0.04, 3.3], [ahead - 0.04, 3.3]], NEITHER);
  }
  area([[2.1, 3.3], [2.62, 3.3], [2.86, 2.86], [2.42, 2.26], [2.2, 2.26], [2.4, 2.84]], NEITHER);
}

function guideFront(g: G) {
  windshieldPath(g);
  g.fillStyle = GLASS;
  g.fill();
  g.fillStyle = LAMP;
  for (const side of [-1, 1]) {
    for (const [x, up, radius] of [...HEADLIGHTS, FOG_LAMP]) {
      g.beginPath();
      g.arc(frontX(FRONT.width / 2 + side * x), frontY(up), frontX(radius), 0, Math.PI * 2);
      g.fill();
    }
  }
}

function guideUpper(g: G, fonts: Fonts) {
  const W = UPPER_GLASS.width * FRONT_PX;
  const H = (UPPER_GLASS.high - UPPER_GLASS.low) * FRONT_PX;
  g.beginPath();
  g.roundRect(W * 0.03, H * 0.05, W * 0.94, H * 0.9, H * 0.14);
  g.fillStyle = GLASS;
  g.fill();
  // The sign is lit from behind, but softer than a headlight.
  g.fillStyle = "#003000";
  writeSign(g, fonts);
}

function guideRear(g: G) {
  const W = FRONT.width * FRONT_PX;
  const H = 3 * FRONT_PX;
  rearWindowPath(g);
  g.fillStyle = GLASS;
  g.fill();
  g.fillStyle = "#001e00"; // dimmer than a headlight, so the LEDs stay red
  for (const x of [0.03, 0.87]) {
    for (const [top, height] of TAIL_LEDS) g.fillRect(W * (x + 0.008), H * top, W * 0.084, H * height);
  }
}

type Panel = "kerb" | "road" | "front" | "upper" | "rear";
export type BusPaint = Record<Panel | `${Panel}Guide` | "visor", THREE.CanvasTexture>;

/** Creates every painted panel, and repaints the lettering once the web fonts are ready. */
export function createBusPaint(): BusPaint {
  const side = [HALF_LENGTH * 2 * PX, HEIGHT * PX] as const;
  const front = [FRONT.width * FRONT_PX, (FRONT.high - FRONT.low) * FRONT_PX] as const;
  const upper = [UPPER_GLASS.width * FRONT_PX, (UPPER_GLASS.high - UPPER_GLASS.low) * FRONT_PX] as const;
  const rear = [FRONT.width * FRONT_PX, 3 * FRONT_PX] as const;
  const style = getComputedStyle(document.documentElement);
  const fonts: Fonts = {
    display: style.getPropertyValue("--font-bus-sign") || "sans-serif",
    livery: style.getPropertyValue("--font-livery") || "serif",
  };
  const build = ([width, height]: readonly [number, number], draw: (g: G, f: Fonts) => void, guide = false) => {
    const [canvas, g] = makeCanvas(Math.round(width), Math.round(height));
    const texture = paintTexture(canvas);
    // Guides hold plain numbers, not colours.
    if (guide) texture.colorSpace = THREE.NoColorSpace;
    const repaint = () => {
      if (!g) return;
      if (guide) {
        g.fillStyle = NEITHER;
        g.fillRect(0, 0, canvas.width, canvas.height);
      }
      draw(g, fonts);
      texture.needsUpdate = true;
    };
    repaint();
    Promise.all([
      document.fonts.load(`800 40px ${fonts.livery}`, company.name),
      document.fonts.load(`800 40px ${fonts.display}`, company.busSign),
    ])
      .then(repaint)
      .catch((error: unknown) => console.warn("Livery fonts did not load, keeping the fallback.", error));
    return texture;
  };
  return {
    kerb: build(side, (g, f) => drawSide(g, true, f)),
    road: build(side, (g, f) => drawSide(g, false, f)),
    front: build(front, drawFront),
    upper: build(upper, drawUpperGlass),
    rear: build(rear, drawRear),
    visor: build([1024, 160], drawVisor),
    kerbGuide: build(side, (g) => guideSide(g, true), true),
    roadGuide: build(side, (g) => guideSide(g, false), true),
    frontGuide: build(front, guideFront, true),
    upperGuide: build(upper, guideUpper, true),
    rearGuide: build(rear, guideRear, true),
  };
}
