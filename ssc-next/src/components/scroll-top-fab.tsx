"use client";
import { useEffect, useState } from "react";

/* Old results.js scroll FAB: the button appears once the page is scrolled past
   300px and jumps back to the top smoothly. The admin shell scrolls its own
   <main> (not the window), so that element is the one watched here. */
const SHOW_AFTER = 300;

export default function ScrollTopFab() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const container = document.querySelector("main");
    const target: HTMLElement | Window = container ?? window;
    const scrolled = () =>
      container ? container.scrollTop : window.scrollY || document.documentElement.scrollTop;

    const onScroll = () => setVisible(scrolled() > SHOW_AFTER);
    target.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => target.removeEventListener("scroll", onScroll);
  }, []);

  const toTop = () => {
    const container = document.querySelector("main");
    if (container) container.scrollTo({ top: 0, behavior: "smooth" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <button
      id="scrollTopFab"
      type="button"
      onClick={toTop}
      aria-label="Scroll to top"
      className={`fixed right-4 bottom-24 lg:bottom-8 lg:right-8 z-20 w-12 h-12 rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-600/40 active:scale-95 transition-all duration-300 flex items-center justify-center ${
        visible ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" />
      </svg>
    </button>
  );
}
