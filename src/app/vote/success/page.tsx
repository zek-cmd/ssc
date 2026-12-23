"use client";
import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { VoteCooldown } from "@/components/vote-cooldown";

/* The 60-second cooldown cookie is readable here (it is not httpOnly). */
function secondsLeft() {
  const m = document.cookie.match(/(?:^|;\s*)ssc_vote_cooldown=(\d+)/);
  if (!m) return 0;
  return Math.max(0, Number(m[1]) - Math.floor(Date.now() / 1000));
}

export default function VoteSuccessPage() {
  const [mode, setMode] = useState<"loading" | "success" | "cooldown">("loading");
  const [code, setCode] = useState("");
  const [voterName, setVoterName] = useState("");
  const [countdown, setCountdown] = useState(10);
  const [left, setLeft] = useState(0);

  useEffect(() => {
    setCode(sessionStorage.getItem("ssc_voter_identifier") || "");
    setVoterName(sessionStorage.getItem("ssc_voter_name") || "");

    /* The receipt is shown once, right after submitting. A refresh (or coming
       back later) has no pending flag, so the voter gets the countdown instead
       of the success screen again. */
    const pending = sessionStorage.getItem("ssc_vote_success_pending");
    if (pending) {
      sessionStorage.removeItem("ssc_vote_success_pending");
      setMode("success");
      return;
    }

    const remaining = secondsLeft();
    if (remaining <= 0) {
      /* Cooldown already over: straight back home. */
      window.location.href = "/";
      return;
    }
    setLeft(remaining);
    setMode("cooldown");
  }, []);

  useEffect(() => {
    if (mode !== "success") return;
    if (countdown <= 0) {
      /* Full page load so /home is read again with the cooldown cookie. */
      window.location.href = "/";
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, mode]);

  if (mode === "loading") {
    return (
      <div className="min-h-dvh flex flex-col bg-zinc-50 dark:bg-zinc-950">
        <SiteHeader pageTitle="Vote Submitted" />
        <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
          <div className="w-full max-w-5xl mx-auto" />
        </main>
      </div>
    );
  }

  if (mode === "cooldown") {
    return (
      <div className="min-h-dvh flex flex-col bg-zinc-50 dark:bg-zinc-950">
        <SiteHeader pageTitle="Vote Submitted" />
        <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
          <div className="text-center max-w-lg mx-auto">
            <VoteCooldown
              seconds={left}
              actionLabel="Back to Home"
              onDone={() => {
                window.location.href = "/";
              }}
            />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col bg-zinc-50 dark:bg-zinc-950">
      <SiteHeader pageTitle="Vote Submitted" />

      <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
        <div className="w-full max-w-5xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
            <div className="flex flex-col items-center justify-center text-center animate-stagger">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-green-100 dark:bg-green-900/40 ring-1 ring-green-200 dark:ring-green-800/50 shadow-lg shadow-green-200/30 dark:shadow-green-900/30 mb-8">
                <svg className="w-10 h-10 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.04em] text-zinc-900 dark:text-white text-balance mb-3">
                Vote Submitted
              </h2>
              <p className="text-zinc-500 dark:text-zinc-400 text-base font-medium">
                Your vote has been recorded. Thank you for participating!
              </p>
            </div>

            <div className="flex flex-col items-center justify-center text-center animate-stagger">
              <div className="card mb-8 text-left w-full max-w-sm">
                <div className="space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-zinc-100 dark:border-zinc-800 gap-3">
                    <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Voter Name</span>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate">{voterName || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-zinc-100 dark:border-zinc-800 gap-3">
                    <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Voter Number</span>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white font-mono break-all">{code || "-"}</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Status</span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400">
                      Submitted
                    </span>
                  </div>
                </div>
              </div>

              <div className="alert-info mb-8 w-full max-w-sm">
                <p className="text-sm font-medium">
                  A vote receipt has been sent to your email address. Please check your inbox (and spam folder) for confirmation.
                </p>
              </div>

              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Returning to homepage in{" "}
                <span id="countdown" className="font-bold text-zinc-900 dark:text-white">{countdown}</span> seconds...
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
