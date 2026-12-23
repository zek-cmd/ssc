"use client";
import { VoteCooldown } from "@/components/vote-cooldown";

/* Shown on /vote while the 60-second wait after a vote is still running.
   When the timer ends the voter is always sent back to the home page, even
   when /vote was opened directly, so the ballot never appears on its own. */
export function VoteCooldownGate({ seconds }: { seconds: number }) {
  return (
    <div className="min-h-dvh flex flex-col bg-zinc-50 dark:bg-zinc-950">
      <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
        <div className="text-center max-w-lg mx-auto">
          <VoteCooldown
            seconds={seconds}
            hideEndCard
            onDone={() => {
              window.location.replace("/");
            }}
          />
        </div>
      </main>
    </div>
  );
}
