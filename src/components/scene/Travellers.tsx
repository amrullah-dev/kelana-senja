"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { roadX, roadY } from "@/lib/landscape";
import { paintTexture } from "./busPaint";
import { toonRamp } from "./toon";

interface Look {
  hair: string;
  top: string;
  topShade: string;
  bottom: string;
  bottomShade: string;
  skirt: boolean;
  scarf?: string;
  bag: "suitcase" | "backpack";
}

const LOOKS: readonly Look[] = [
  { hair: "#3a2a33", top: "#f4efe6", topShade: "#c9c3cf", bottom: "#4c6a9c", bottomShade: "#344a75", skirt: true, bag: "suitcase" },
  { hair: "#22222e", top: "#7f9a72", topShade: "#58704f", bottom: "#4a4a58", bottomShade: "#32323f", skirt: false, bag: "backpack" },
  { hair: "#c58a96", scarf: "#d9a3ab", top: "#c9687a", topShade: "#99485c", bottom: "#e6dccd", bottomShade: "#b8adab", skirt: true, bag: "suitcase" },
];

type G = CanvasRenderingContext2D;

/** Fills a shape, then shades its right half, the way a cel is painted. */
function cel(g: G, base: string, shade: string, path: () => void, split = 0.12) {
  g.save();
  g.beginPath();
  path();
  g.closePath();
  g.fillStyle = base;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = "#2b2838";
  g.stroke();
  g.clip();
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(256 * (0.5 + split), 0);
  g.lineTo(256 * (0.44 + split), 640);
  g.lineTo(256, 640);
  g.lineTo(256, 0);
  g.fill();
  g.restore();
}

/** An adult of about seven heads, standing with one hand on the luggage. */
function drawTraveller(g: G, look: Look) {
  const skin = "#f2c9ac";
  const skinShade = "#c98f80";
  g.lineJoin = "round";
  if (look.bag === "suitcase") {
    cel(g, "#e0b04a", "#a87b2c", () => g.roundRect(182, 456, 62, 122, 10), 0.36);
    g.lineWidth = 5;
    g.strokeStyle = "#3a3646";
    g.strokeRect(196, 372, 32, 84);
  } else cel(g, "#b5653c", "#824226", () => g.roundRect(66, 128, 124, 150, 30));
  if (!look.scarf && look.skirt) {
    cel(g, look.hair, "#231821", () => {
      g.moveTo(92, 60);
      g.bezierCurveTo(70, 130, 64, 190, 78, 236);
      g.bezierCurveTo(100, 226, 156, 226, 172, 206);
      g.bezierCurveTo(176, 160, 172, 110, 164, 60);
    });
  }
  // Legs, or shins below a long skirt
  for (const x of [100, 134]) {
    cel(g, look.skirt ? skin : look.bottom, look.skirt ? skinShade : look.bottomShade, () => {
      g.moveTo(x, 330);
      g.lineTo(x + 28, 330);
      g.lineTo(x + 22, 600);
      g.lineTo(x + 5, 600);
    });
    cel(g, "#f4f4f8", "#a9a9bd", () => g.roundRect(x - 3, 592, 34, 22, 9));
  }
  if (look.skirt) {
    cel(g, look.bottom, look.bottomShade, () => {
      g.moveTo(98, 292);
      g.lineTo(162, 292);
      g.bezierCurveTo(176, 380, 190, 470, 196, 520);
      g.quadraticCurveTo(130, 540, 68, 518);
      g.bezierCurveTo(74, 460, 86, 380, 98, 292);
    });
  }
  // Arms
  cel(g, look.top, look.topShade, () => {
    g.moveTo(88, 142);
    g.bezierCurveTo(66, 190, 66, 260, 72, 312);
    g.lineTo(92, 312);
    g.lineTo(106, 170);
  });
  cel(g, look.top, look.topShade, () => {
    g.moveTo(170, 142);
    g.bezierCurveTo(196, 190, 206, 270, 214, 358);
    g.lineTo(196, 364);
    g.lineTo(154, 190);
  });
  cel(g, skin, skinShade, () => g.ellipse(81, 322, 9, 14, 0, 0, Math.PI * 2));
  cel(g, skin, skinShade, () => g.ellipse(206, 368, 10, 12, 0, 0, Math.PI * 2));
  // Torso and neck
  cel(g, look.top, look.topShade, () => {
    g.moveTo(112, 128);
    g.bezierCurveTo(84, 134, 84, 170, 92, 220);
    g.lineTo(94, 338);
    g.lineTo(166, 338);
    g.lineTo(168, 220);
    g.bezierCurveTo(176, 170, 176, 134, 146, 128);
  });
  cel(g, skin, skinShade, () => g.rect(119, 104, 22, 30));
  // Head
  if (look.scarf) {
    cel(g, look.scarf, "#a8727f", () => {
      g.moveTo(130, 26);
      g.bezierCurveTo(74, 26, 84, 110, 82, 168);
      g.quadraticCurveTo(130, 196, 178, 168);
      g.bezierCurveTo(176, 110, 186, 26, 130, 26);
    });
  }
  cel(g, skin, skinShade, () => {
    g.moveTo(97, 66);
    g.bezierCurveTo(96, 96, 114, 116, 130, 118);
    g.bezierCurveTo(146, 116, 164, 96, 163, 66);
    g.bezierCurveTo(156, 40, 104, 40, 97, 66);
  });
  g.fillStyle = "#2b2430";
  for (const x of [115, 146]) {
    g.beginPath();
    g.ellipse(x, 82, 4.4, 6.5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(x - 7, 73, 14, 3);
  }
  g.fillStyle = "#a4564f";
  g.fillRect(126, 102, 9, 2.5);
  if (!look.scarf) {
    cel(g, look.hair, "#17141d", () => {
      g.moveTo(94, 82);
      g.bezierCurveTo(78, 14, 182, 14, 167, 82);
      g.quadraticCurveTo(160, 62, 150, 54);
      g.quadraticCurveTo(142, 66, 124, 70);
      g.quadraticCurveTo(128, 60, 126, 54);
      g.quadraticCurveTo(104, 66, 94, 82);
    });
  }
}

/** People waiting on the far kerb, painted on cards that face the opening shot. */
export function Travellers() {
  const people = useMemo(
    () =>
      LOOKS.map((look, i) => {
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 640;
        const g = canvas.getContext("2d");
        if (g) drawTraveller(g, look);
        const u = 24.5 - i * 1.25 - (i === 2 ? 0.7 : 0);
        return { texture: paintTexture(canvas), position: [roadX(u) + 6.2 + i * 0.35, roadY(u) + 0.86, -u] as const };
      }),
    [],
  );
  useEffect(() => () => people.forEach((p) => p.texture.dispose()), [people]);
  return people.map(({ texture, position }) => (
    <mesh key={texture.uuid} position={[...position]} rotation-y={Math.PI + 0.95} castShadow>
      <planeGeometry args={[0.72, 1.8]} />
      <meshToonMaterial gradientMap={toonRamp} map={texture} alphaTest={0.5} side={THREE.DoubleSide} />
    </mesh>
  ));
}
