import * as THREE from "three";
import { lerp } from "@/lib/landscape";

/** Scroll position along the trip: 0 = departure, 1 = arrival. */
export const journey = {
  target: 0,
  current: 0,
  /** Smoothed driving speed in metres per second; negative when scrolling back. */
  speed: 0,
};

export interface Stop {
  /** Document offset in pixels. */
  top: number;
  /** Position along the trip. */
  t: number;
}

/** Maps a scroll offset to a trip position, so content height never desyncs the bus. */
export function progressAt(scrollY: number, stops: readonly Stop[]): number {
  let previous = stops[0];
  if (!previous || scrollY <= previous.top) return previous?.t ?? 0;
  for (const stop of stops.slice(1)) {
    if (scrollY < stop.top) {
      const local = (scrollY - previous.top) / (stop.top - previous.top);
      return previous.t + (stop.t - previous.t) * local;
    }
    previous = stop;
  }
  return previous.t;
}

export const busDistance = (t: number) => lerp(20, 372, t);

/** Camera offset from the bus: x = right of the bus, y = up, z = ahead of it. */
const shot = (right: number, up: number, ahead: number) => new THREE.Vector3(right, up, ahead);

// Seven shots, evenly spaced. 0 departure, 2 routes, 4 facilities (on the bridge), 6 booking.
export const cameraShots = new THREE.CatmullRomCurve3([
  shot(-7.4, 0.2, 13),
  shot(-13, 3, 7),
  shot(10, 9, -20),
  shot(16, 5, -10),
  shot(20, 1.8, 5),
  shot(4, 11, -20),
  shot(-15, 0.7, 7),
]);
