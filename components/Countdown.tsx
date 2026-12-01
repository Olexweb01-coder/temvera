"use client";

import { useEffect } from "react";

/* Loads three.js (bundled with the site, no outside CDN) and starts the launch page. */
export default function Countdown() {
  useEffect(() => {
    let cancelled = false;
    Promise.all([import("three"), import("@/lib/countdown.js")]).then(([THREE, mod]) => {
      if (!cancelled) mod.initCountdown(THREE);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
