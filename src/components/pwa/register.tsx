"use client";

import { useEffect } from "react";
import { inTelegram } from "@/lib/pwa-client";
import { SW_URL } from "@/lib/pwa";

/**
 * Registers the service worker on the regular web, production builds only. Inside Telegram it
 * removes any worker instead: the Mini App always talks to the network directly.
 */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const run = () => {
      if (inTelegram()) {
        void navigator.serviceWorker
          .getRegistrations()
          .then((rs) => rs.forEach((r) => void r.unregister()))
          .catch(() => {});
        return;
      }
      navigator.serviceWorker.register(SW_URL, { scope: "/" }).catch(() => {});
    };
    // After load and a moment for telegram-web-app.js, so the Telegram check is reliable.
    const later = () => setTimeout(run, 2000);
    if (document.readyState === "complete") {
      const id = later();
      return () => clearTimeout(id);
    }
    window.addEventListener("load", later, { once: true });
    return () => window.removeEventListener("load", later);
  }, []);
  return null;
}
