import { redirect } from "next/navigation";
import Link from "next/link";
import { cookies } from "next/headers";
import { getSwitch } from "@/lib/settings";
import { getSessionUser } from "@/lib/auth";
import { SiteHeader } from "@/components/site-header";
import { VoteCooldown } from "@/components/vote-cooldown";
import { GuestEntry } from "@/components/guest-entry";

export const dynamic = "force-dynamic";

/* The old public home: logo header, then one centred message — Ready to Vote,
   Please Wait with a cooldown, or Voting is Closed. */
export default async function HomePage() {
  const sw = await getSwitch();
  const user = await getSessionUser();

  /* Guest Mode on but no session yet: a page render cannot write the cookie,
     so the guest session is started in the browser and the page reloads. */
  if (!user) {
    if (sw.enable_guest) return <GuestEntry />;
    redirect("/");
  }

  const votingOpen = !!sw.enable_vote && !!sw.enable_site;
  /* The 60-second wait after a vote, set by the vote route (old
     global_vote_cooldown_until). */
  const jar = await cookies();
  const until = Number(jar.get("ssc_vote_cooldown")?.value || 0);
  const cooldown = Math.max(0, until - Math.floor(Date.now() / 1000));

  return (
    <div className="min-h-dvh flex flex-col bg-zinc-50 dark:bg-zinc-950">
      <SiteHeader />

      <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
        <div className="text-center max-w-lg mx-auto">
          {votingOpen && cooldown > 0 ? (
            <VoteCooldown seconds={cooldown} />
          ) : votingOpen ? (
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
          ) : (
            <div className="animate-stagger">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-amber-100 dark:bg-amber-900/40 ring-1 ring-amber-200 dark:ring-amber-800/50 shadow-lg shadow-amber-200/30 dark:shadow-amber-900/30 mb-8">
                <svg className="w-10 h-10 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.04em] text-zinc-900 dark:text-white text-balance mb-3">
                Voting is Currently Closed
              </h2>
              <p className="text-zinc-500 dark:text-zinc-400 text-base font-medium">
                The election period is not active. Please check back later.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
