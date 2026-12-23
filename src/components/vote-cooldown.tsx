"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/* Old home.js cooldown timer: counts the 60 seconds after a vote, then swaps
   itself for the Ready to Vote card with the Proceed to Vote button.
   When `onDone` is given the caller decides what happens next instead. */
export function VoteCooldown({
  seconds,
  onDone,
  actionLabel,
  hideEndCard,
}: {
  seconds: number;
  onDone?: () => void;
  actionLabel?: string;
  /* Callers that leave the page on their own (redirect) keep the wait card
     on screen instead of flashing the Ready to Vote card. */
  hideEndCard?: boolean;
}) {
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    if (left <= 0) return;
    const id = window.setTimeout(() => setLeft((v) => v - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left]);

  useEffect(() => {
    if (left <= 0 && onDone) onDone();
  }, [left, onDone]);

  if (left <= 0 && !(hideEndCard && onDone)) {
    if (onDone) {
      return (
        <div className="animate-stagger">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-blue-100 dark:bg-blue-900/40 ring-1 ring-blue-200 dark:ring-blue-800/50 shadow-lg shadow-blue-200/30 dark:shadow-blue-900/30 mb-8">
            <svg className="w-10 h-10 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
            </svg>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.04em] text-zinc-900 dark:text-white text-balance mb-3">
            Ready to Vote
          </h2>
          <p className="text-zinc-500 dark:text-zinc-400 text-base font-medium mb-10">
            Cast your vote for the student council elections.
          </p>
          <button type="button" onClick={onDone} className="btn-primary text-lg px-10 py-4 inline-flex">
            <span>{actionLabel || "Continue"}</span>
          </button>
        </div>
      );
    }

    return (
      <div className="animate-stagger">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-blue-100 dark:bg-blue-900/40 ring-1 ring-blue-200 dark:ring-blue-800/50 shadow-lg shadow-blue-200/30 dark:shadow-blue-900/30 mb-8">
          <svg className="w-10 h-10 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
          </svg>
        </div>
        <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.04em] text-zinc-900 dark:text-white text-balance mb-3">
          Ready to Vote
        </h2>
        <p className="text-zinc-500 dark:text-zinc-400 text-base font-medium mb-10">
          Cast your vote for the student council elections.
        </p>
        <Link href="/vote" className="btn-primary text-lg px-10 py-4 group inline-flex">
          <span>Proceed to Vote</span>
          <svg className="ml-3 w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
          </svg>
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-stagger" id="cooldownSection">
      <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-amber-100 dark:bg-amber-900/40 ring-1 ring-amber-200 dark:ring-amber-800/50 shadow-lg shadow-amber-200/30 dark:shadow-amber-900/30 mb-8">
        <svg className="w-10 h-10 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.04em] text-zinc-900 dark:text-white text-balance mb-3">
        Please Wait
      </h2>
      <p className="text-zinc-500 dark:text-zinc-400 text-base font-medium mb-4">
        Next voter will be available shortly.
      </p>
      <p className="text-zinc-500 dark:text-zinc-400 text-sm mb-10">
        Time remaining:{" "}
        <span id="cooldownTimer" className="font-bold text-zinc-900 dark:text-white">{left}</span> seconds
      </p>
      <div className="w-full bg-zinc-200 dark:bg-zinc-800 rounded-full h-3 mb-10 overflow-hidden">
        <div
          id="cooldownProgress"
          className="h-full bg-amber-500 rounded-full transition-all duration-1000"
          style={{ width: `${(left / Math.max(seconds, 1)) * 100}%` }}
        />
      </div>
    </div>
  );
}
