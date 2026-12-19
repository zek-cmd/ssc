"use client";
import { useEffect } from "react";

/* Old public.js / admin.js heartbeat: ping every 2 minutes, and only while the
   tab is actually in front of the user. Hidden tabs do not ping. */
const PING_MS = 120_000;

export function Heartbeat() {
  useEffect(() => {
    let active = !document.hidden && document.hasFocus();
    let interval: number | null = null;

    async function ping() {
      if (!active) return;
      try {
        const res = await fetch("/api/heartbeat", {
          method: "POST",
          headers: { "X-Requested-With": "XMLHttpRequest" },
        });
        if (!res.ok) return;
        await res.json().catch(() => null);
      } catch {
        // Network hiccup must never disturb the page.
      }
    }

    function start() {
      if (interval !== null) return;
      interval = window.setInterval(ping, PING_MS);
    }

    function stop() {
      if (interval === null) return;
      window.clearInterval(interval);
      interval = null;
    }

    function onVisibility() {
      active = !document.hidden && document.hasFocus();
      if (active) start();
      else stop();
    }

    function onFocus() {
      active = true;
      start();
    }

    function onBlur() {
      active = false;
      stop();
    }

    if (active) start();
    void ping(); // heartbeat on every page load, like the old pingSession(true)

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  return null;
}
