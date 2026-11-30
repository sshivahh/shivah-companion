"use client";

import { useEffect } from "react";

/** Registers /sw.js in production builds (it would get in the way of hot reload in dev). */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Not fatal: the app works without it, just without the offline page.
    });
  }, []);
  return null;
}
