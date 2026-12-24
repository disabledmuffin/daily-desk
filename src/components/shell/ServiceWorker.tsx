"use client";

import { useEffect } from "react";
import { asset } from "@/lib/base-path";

/** Registers the offline service worker in production builds only. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(asset("/sw.js")).catch(() => {});
  }, []);
  return null;
}
