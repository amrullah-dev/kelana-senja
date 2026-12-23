"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";
import { journey, progressAt, type Stop } from "@/lib/journey";

const TripCanvas = dynamic(() => import("./scene/TripCanvas"), { ssr: false });

function supportsWebGL(): boolean {
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return context !== null;
}

/** If the scene fails, the CSS backdrop underneath stays visible. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("Trip scene failed, using the static backdrop.", error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function useScrollJourney() {
  useEffect(() => {
    let stops: Stop[] = [];
    const update = () => {
      journey.target = progressAt(window.scrollY, stops);
    };
    const measure = () => {
      const limit = document.documentElement.scrollHeight - window.innerHeight;
      stops = Array.from(document.querySelectorAll<HTMLElement>("[data-stop]"), (el) => ({
        top: Math.min(limit, el.getBoundingClientRect().top + window.scrollY),
        t: Number(el.dataset.stop),
      }));
      update();
    };
    measure();
    journey.current = journey.target;
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", update);
    };
  }, []);
}

export function Backdrop() {
  const [supported, setSupported] = useState(false);
  useScrollJourney();
  useEffect(() => setSupported(supportsWebGL()), []);

  return (
    <div className="backdrop" aria-hidden="true">
      {supported && (
        <SceneBoundary>
          <TripCanvas />
        </SceneBoundary>
      )}
    </div>
  );
}
