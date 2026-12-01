"use client";

import { useEffect } from "react";

/* Starts the launch page. The 3D engine (bundled, no outside CDN) is only downloaded
   on devices and connections that can handle it; weak ones get the light version. */
export default function Countdown() {
  useEffect(() => {
    let cancelled = false;
    import("@/lib/countdown.js").then(async (mod) => {
      const three = mod.isLite() ? null : await import("@/lib/three-lite").catch(() => null);
      if (!cancelled) mod.initCountdown(three);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
