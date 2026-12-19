"use client";
import { useEffect, useRef } from "react";

/* Cloudflare Turnstile widget, same bot check the PHP system used on the
   voter login, the ballot and the admin login.

   The script is loaded once per page with render=explicit, then each widget
   is drawn by hand into its own container. When no site key is configured the
   component renders nothing and the server treats the check as skipped. */

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      remove: (id: string) => void;
      reset: (id: string) => void;
    };
  }
}

let scriptLoading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (scriptLoading) return scriptLoading;
  scriptLoading = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-turnstile="1"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("turnstile")));
      return;
    }
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.defer = true;
    s.dataset.turnstile = "1";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("turnstile"));
    document.head.appendChild(s);
  });
  return scriptLoading;
}

export function Turnstile({
  onToken,
  onError,
  theme = "auto",
}: {
  onToken: (token: string) => void;
  onError?: (reason: string) => void;
  theme?: "auto" | "light" | "dark";
}) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const holder = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  /* The callback lives in a ref so a parent passing an inline function does
     not tear the widget down and draw it again on every render. */
  const cb = useRef(onToken);
  cb.current = onToken;
  const err = useRef(onError);
  err.current = onError;

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !holder.current || !window.turnstile) return;
        if (widgetId.current) return;
        widgetId.current = window.turnstile.render(holder.current, {
          sitekey: siteKey,
          theme,
          callback: (token: string) => cb.current(token),
          "expired-callback": () => cb.current(""),
          "error-callback": (code?: string) => {
            cb.current("");
            err.current?.(String(code || "error"));
          },
        });
      })
      .catch(() => {
        /* Cloudflare unreachable or the script blocked - tell the caller so the
           page does not sit on a spinner forever. */
        err.current?.("script");
      });
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetId.current);
        } catch {
          /* widget already gone */
        }
        widgetId.current = null;
      }
    };
  }, [siteKey, theme]);

  if (!siteKey) return null;
  return <div ref={holder} className="cf-turnstile flex justify-center" />;
}
