"use client";
import { useEffect, useState } from "react";

export function PageLoader() {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setHidden(true), 450);
    return () => window.clearTimeout(timer);
  }, []);

  if (hidden) return null;

  return (
    <div
      id="pageLoader"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-50 dark:bg-black transition-opacity duration-300"
    >
      <div className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/softnet.png" alt="SOFTNET Logo" className="w-20 h-20 mx-auto mb-4 animate-pulse" />
        <div className="flex items-center justify-center gap-1">
          <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce loader-dot-1" />
          <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce loader-dot-2" />
          <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce loader-dot-3" />
        </div>
      </div>
    </div>
  );
}
