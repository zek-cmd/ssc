"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useEscape } from "@/lib/use-escape";
import { useDebouncedValue } from "@/lib/use-debounce";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site-header";
import { PageLoader } from "@/components/page-loader";
import { Turnstile } from "@/components/turnstile";

type Partylist = { name: string; badgeColor?: string | null; badgeTextColor?: string | null };
type Candidate = {
  id: number;
  name: string;
  platform?: string | null;
  imagePath?: string | null;
  isDefaultWinner?: boolean;
  partylist?: Partylist | null;
};
type Position = { id: number; name: string; description?: string | null; candidates: Candidate[] };
type Section = { id: number; name: string };

function imageSrc(imagePath: string) {
  return imagePath.startsWith("/") ? imagePath : `/candidate_images/${imagePath.split("/").pop()}`;
}

export default function VoteBallot() {
  const router = useRouter();

  // Ballot data, loaded once from the same endpoint the old page used.
  const [positions, setPositions] = useState<Position[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [isTestVote, setIsTestVote] = useState(false);
  const [loading, setLoading] = useState(true);
  const [turnstileToken, setTurnstileToken] = useState("");
  /* Old vote.php opened on a bare Turnstile gate: the ballot stayed hidden
     until the check came back, then appeared after a 2-second beat. */
  const gated = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const [gateOpen, setGateOpen] = useState(gated);
  /* A blocked script or a failed challenge must not leave the ballot stuck on
     the gate - the voter gets a plain retry instead. */
  const [gateError, setGateError] = useState("");

  // The old ballot was two steps: 1 = pick candidates, 2 = review and submit.
  const [step, setStep] = useState<1 | 2>(1);
  const [selections, setSelections] = useState<Record<number, number>>({});

  // Voter details, only used when test vote mode is off.
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sectionId, setSectionId] = useState<number | null>(null);
  const [sectionLabel, setSectionLabel] = useState("");
  const [sectionWarning, setSectionWarning] = useState(false);

  // Section picker modal.
  const [sectionOpen, setSectionOpen] = useState(false);
  const [sectionQuery, setSectionQuery] = useState("");
  const debouncedSectionQuery = useDebouncedValue(sectionQuery, 300);

  useEscape(sectionOpen, () => setSectionOpen(false));
  const sectionSearchRef = useRef<HTMLInputElement | null>(null);

  // Full-screen "Your Selections" review modal.
  const [reviewOpen, setReviewOpen] = useState(false);

  useEscape(reviewOpen, () => {
    if (!submitting) setReviewOpen(false);
  });

  // Confirm checkbox plus the old 3-second countdown before Submit appears.
  const [confirmed, setConfirmed] = useState(false);
  const [waitLeft, setWaitLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const total = positions.length;
  const chosen = Object.keys(selections).length;
  const allChosen = total > 0 && chosen >= total;

  useEffect(() => {
    fetch("/api/vote")
      .then(async (r) => {
        if (r.status === 401) {
          router.push("/");
          return;
        }
        const d = await r.json();
        if (!d.success) {
          toast.error(d.error || "Could not load the ballot");
          return;
        }
        const data: Position[] = d.data;
        setPositions(data);
        setSections(d.sections || []);
        setIsTestVote(!!d.isTestVote);

        // A position with a fixed winner is locked and pre-selected, exactly
        // like the old page did with is_default_winner.
        const preset: Record<number, number> = {};
        for (const p of data) {
          const winner = p.candidates.find((c) => !!c.isDefaultWinner);
          if (winner) preset[p.id] = winner.id;
        }
        setSelections(preset);
      })
      .catch(() => toast.error("Could not load the ballot"))
      .finally(() => setLoading(false));
  }, [router]);

  // Old confirm countdown: 3 -> 2 -> 1, then the Submit button slides in.
  useEffect(() => {
    if (!confirmed) {
      setWaitLeft(0);
      return;
    }
    setWaitLeft(3);
    const id = setInterval(() => {
      setWaitLeft((n) => {
        if (n <= 1) {
          clearInterval(id);
          return 0;
        }
        return n - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [confirmed]);

  useEffect(() => {
    if (sectionOpen) setTimeout(() => sectionSearchRef.current?.focus(), 50);
  }, [sectionOpen]);

  const filteredSections = useMemo(() => {
    const q = debouncedSectionQuery.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter((s) => s.name.toLowerCase().includes(q));
  }, [sections, debouncedSectionQuery]);

  function pickCandidate(positionId: number, candidateId: number, locked: boolean) {
    if (locked) return;
    setSelections((s) => ({ ...s, [positionId]: candidateId }));
    setReviewOpen(false);
  }

  function proceed() {
    if (!allChosen) {
      toast.error("Please select a candidate for each position.");
      return;
    }
    setStep(2);
    setConfirmed(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function backToVoting() {
    setStep(1);
    setConfirmed(false);
    setReviewOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function pickSection(s: Section) {
    setSectionId(s.id);
    setSectionLabel(s.name);
    setSectionWarning(false);
    setSectionOpen(false);
    setSectionQuery("");
  }

  async function submit() {
    if (!confirmed) {
      toast.error("Please confirm that you have reviewed your selections before submitting.");
      return;
    }
    if (!isTestVote) {
      if (!name.trim()) {
        toast.error("Please enter your full name");
        return;
      }
      if (!email.trim()) {
        toast.error("Please enter your email address");
        return;
      }
      if (!sectionId) {
        setSectionWarning(true);
        setSectionOpen(true);
        return;
      }
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selections,
          name: name.trim(),
          email: email.trim(),
          sectionId: sectionId ?? undefined,
          turnstileToken: turnstileToken || undefined,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!d.success) {
        toast.error(d.error || "Failed to submit vote");
        return;
      }
      sessionStorage.setItem("ssc_voter_identifier", d.voterIdentifier || "");
      sessionStorage.setItem("ssc_voter_name", name.trim());
      /* Marks that this browser tab just finished a vote, so /vote/success
         shows the receipt once and the countdown on every later refresh. */
      sessionStorage.setItem("ssc_vote_success_pending", "1");
      /* A real page load instead of a client-side navigation: the router cache
         would otherwise hand back the /home page rendered before the vote and
         the 60-second countdown would be skipped on refresh. */
      window.location.href = "/vote/success";
    } catch {
      toast.error("An error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function onGateToken(token: string) {
    setTurnstileToken(token);
    if (!token) return;
    setGateError("");
    setTimeout(() => setGateOpen(false), 2000);
  }

  if (loading)
    return (
      <div className="min-h-dvh bg-zinc-50 dark:bg-zinc-950">
        <PageLoader />
      </div>
    );

  return (
    <div className="min-h-dvh flex flex-col bg-zinc-50 dark:bg-zinc-950">
      <SiteHeader pageTitle="SOFTNET Information Technology Center, Inc." backHref="/" />

      <main className="flex-1 px-0 py-6 sm:py-8">
        <div className="w-full">
          {/* ---------- Bot check gate (old #turnstileGate) ---------- */}
          {gateOpen ? (
            <div className="min-h-[60vh] flex items-center justify-center px-4 sm:px-6 lg:px-8">
              <div className="w-full max-w-sm text-center">
                <Turnstile onToken={onGateToken} onError={(r) => setGateError(r)} />
                {gateError ? (
                  <div className="mt-6 space-y-3">
                    <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                      The bot check could not load. Check your connection, then try again.
                    </p>
                    <div className="flex justify-center gap-3">
                      <button
                        type="button"
                        className="btn-primary px-6 py-2 text-sm"
                        onClick={() => {
                          setGateError("");
                          window.location.reload();
                        }}
                      >
                        Try again
                      </button>
                      <button
                        type="button"
                        className="btn-secondary px-6 py-2 text-sm"
                        onClick={() => setGateOpen(false)}
                      >
                        Continue anyway
                      </button>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Continuing without the check will be refused when you submit.
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* ---------- STEP 1: pick a candidate for every position ---------- */}
          {!gateOpen && step === 1 ? (
            <div className="px-2 sm:px-4 lg:px-6 pb-24 sm:pb-28">
              <div className="space-y-8 sm:space-y-10 w-full">
                {positions.map((position) => {
                  const winner = position.candidates.find((c) => !!c.isDefaultWinner);
                  const locked = !!winner;
                  return (
                    <div key={position.id} className="mb-8 sm:mb-10">
                      <div className="mb-4 px-1 flex items-center gap-3">
                        <h3 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-zinc-900 dark:text-white">
                          {position.name}
                        </h3>
                        {selections[position.id] ? (
                          <svg className="w-7 h-7 sm:w-8 sm:h-8 text-green-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                          </svg>
                        ) : null}
                      </div>
                      {position.description ? (
                        <p className="px-1 mb-3 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 font-medium -mt-2">
                          {position.description}
                        </p>
                      ) : null}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                        {position.candidates.map((candidate) => {
                          const active = selections[position.id] === candidate.id;
                          const pl = candidate.partylist;
                          return (
                            <button
                              type="button"
                              key={candidate.id}
                              onClick={() => pickCandidate(position.id, candidate.id, locked)}
                              disabled={locked}
                              aria-pressed={active}
                              className={`relative flex flex-col items-center text-center p-4 sm:p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 transition-all duration-300 select-none touch-manipulation group ${
                                locked
                                  ? "cursor-not-allowed opacity-60"
                                  : "cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                              } ${active ? "ring-4 ring-blue-500 bg-blue-50/50 dark:bg-blue-950/30" : ""}`}
                            >
                              <div className="relative z-10 w-40 h-40 sm:w-56 sm:h-56 lg:w-72 lg:h-72 mb-4 flex items-center justify-center">
                                {candidate.imagePath ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={imageSrc(candidate.imagePath)}
                                    alt={candidate.name}
                                    loading="lazy"
                                    className="w-full h-full object-contain"
                                  />
                                ) : (
                                  <svg className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 text-zinc-300 dark:text-zinc-600" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                                  </svg>
                                )}
                              </div>

                              {candidate.isDefaultWinner ? (
                                <span className="pointer-events-none absolute top-2 left-0 right-0 z-20 mx-auto w-max px-5 py-1.5 rounded-md bg-amber-400 text-amber-950 text-sm sm:text-base font-black uppercase tracking-widest shadow-lg select-none">
                                  WINNER
                                </span>
                              ) : null}

                              <span className="relative z-10 font-bold text-zinc-900 dark:text-white text-base sm:text-lg lg:text-xl">
                                {candidate.name}
                              </span>

                              {pl?.name ? (
                                <span
                                  className="relative z-10 badge-blue text-[11px] sm:text-xs mt-2 px-3 py-1"
                                  style={{
                                    backgroundColor: pl.badgeColor || "#1e40af",
                                    color: pl.badgeTextColor || "#ffffff",
                                    border: "1px solid #ccc",
                                    borderRadius: "8px",
                                  }}
                                >
                                  {pl.name}
                                </span>
                              ) : null}

                              {candidate.platform ? (
                                <p className="mt-2 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 line-clamp-2">
                                  {candidate.platform}
                                </p>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                      {position.candidates.length === 0 ? (
                        <p className="text-sm text-zinc-500 dark:text-zinc-400 px-1">No candidates yet for this position.</p>
                      ) : null}
                    </div>
                  );
                })}

                {positions.length === 0 ? (
                  <div className="card max-w-lg mx-auto text-center">
                    <p className="text-zinc-500 dark:text-zinc-400 font-medium">
                      No positions have been set up yet.
                    </p>
                  </div>
                ) : null}
              </div>

              {/* Sticky proceed button, shown once every position is picked. */}
              {allChosen ? (
                <div className="fixed bottom-0 left-0 right-0 z-20 px-3 sm:px-6 lg:px-8 py-3 sm:py-4">
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={proceed}
                      className="btn-primary px-6 text-base sm:text-lg py-3 sm:py-4 shadow-2xl shadow-blue-600/30"
                    >
                      Click to Proceed
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Selection counter chip. */}
              {chosen > 0 && !allChosen ? (
                <div className="fixed bottom-32 md:bottom-24 left-3 md:left-6 z-10">
                  <div className="flex items-center gap-1.5 md:gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-white/90 dark:bg-zinc-900/90 backdrop-blur ring-1 ring-zinc-200 dark:ring-zinc-700 shadow-lg shadow-zinc-500/20">
                    <svg className="w-3.5 h-3.5 md:w-4 md:h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="text-xs md:text-sm font-semibold text-zinc-900 dark:text-white">
                      {chosen}/{total} Selected
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* ---------- STEP 2: review, confirm, submit ---------- */}
          {step === 2 ? (
            <div className="px-4 sm:px-6 lg:px-8">
              <div className="w-full max-w-2xl lg:max-w-6xl mx-auto">
                {isTestVote ? (
                  <div className="alert-warning mb-4 sm:mb-6">
                    <div className="flex items-start gap-3">
                      <svg className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      <p className="text-sm sm:text-lg font-bold">
                        THIS IS A TEST VOTE — This will be counted in official results.
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
                  {!isTestVote ? (
                    <div className="card flex flex-col gap-5 sm:gap-6">
                      <div>
                        <label htmlFor="nameInput" className="block text-sm sm:text-lg font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                          Full Name
                        </label>
                        <input
                          id="nameInput"
                          type="text"
                          required
                          className="input-field text-sm sm:text-lg"
                          placeholder="Enter your Name, (First Name, Middle Initials, Last Name)"
                          autoComplete="off"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                      </div>

                      <div>
                        <label htmlFor="sectionInput" className="block text-sm sm:text-lg font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                          Section
                        </label>
                        <div className="relative">
                          <input
                            id="sectionInput"
                            type="text"
                            readOnly
                            value={sectionLabel}
                            placeholder="Tap to pick your section (e.g. IT 101)"
                            autoComplete="off"
                            role="combobox"
                            aria-haspopup="dialog"
                            aria-expanded={sectionOpen}
                            onClick={() => setSectionOpen(true)}
                            className="input-field cursor-pointer relative bg-transparent pr-10 text-sm sm:text-lg"
                          />
                          <button
                            type="button"
                            aria-label="Show sections"
                            onClick={() => setSectionOpen(true)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 dark:text-zinc-400"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                            </svg>
                          </button>
                        </div>
                        {sectionWarning ? (
                          <p className="mt-2 text-sm sm:text-lg font-semibold text-red-600 dark:text-red-400">
                            Invalid section name
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label htmlFor="emailInput" className="block text-sm sm:text-lg font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                          Email Address
                        </label>
                        <input
                          id="emailInput"
                          type="email"
                          required
                          className="input-field text-sm sm:text-lg"
                          placeholder="Enter email to receive vote receipt"
                          autoComplete="off"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                        <p className="mt-2 text-sm sm:text-lg font-semibold text-amber-600 dark:text-amber-400">
                          ⚠️ Please make sure you provide a valid and active email address.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <div className={`flex flex-col gap-4 sm:gap-6 ${isTestVote ? "lg:col-span-2 max-w-2xl mx-auto w-full" : ""}`}>
                    <div className="flex flex-col gap-3 sm:gap-4">
                      <button
                        type="button"
                        onClick={() => setReviewOpen(true)}
                        className="btn-secondary w-full px-6 sm:px-8 py-2.5 sm:py-3 text-sm sm:text-lg"
                      >
                        Review Selections
                      </button>
                      <button
                        type="button"
                        onClick={submit}
                        disabled={submitting || !confirmed || waitLeft > 0}
                        className={`btn-primary w-full px-6 sm:px-8 py-2.5 sm:py-3 text-sm sm:text-lg font-bold transition-all duration-200 ease-out ${
                          confirmed && waitLeft === 0 ? "" : "hidden opacity-0 translate-x-4"
                        }`}
                      >
                        {submitting ? "Submitting..." : "Submit Vote"}
                      </button>
                    </div>

                    <div className="alert-warning">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          id="confirmVoteCheckbox"
                          checked={confirmed}
                          onChange={(e) => setConfirmed(e.target.checked)}
                          className="mt-1 h-5 w-5 rounded border-zinc-300 dark:border-zinc-600 text-blue-600 focus:ring-blue-500 dark:focus:ring-blue-400 dark:bg-zinc-800 cursor-pointer"
                        />
                        <label htmlFor="confirmVoteCheckbox" className="text-sm sm:text-lg font-semibold cursor-pointer select-none">
                          ⚠️ I CONFIRM that I have reviewed my selections and understand that once submitted, my vote is FINAL and changes will NOT be allowed.
                        </label>
                      </div>
                      {waitLeft > 0 ? (
                        <p className="mt-2 text-sm sm:text-lg font-bold text-blue-600 dark:text-blue-400">
                          Please wait {waitLeft}...
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* ---------- Section picker modal ---------- */}
          {sectionOpen ? (
            <div className="fixed inset-0 z-[60]">
              <div
                className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm"
                onClick={() => setSectionOpen(false)}
              />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] sm:max-w-md max-h-[85dvh] flex flex-col bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl ring-1 ring-zinc-200 dark:ring-zinc-800 p-6 space-y-4">
                <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Select your Section</h3>
                <div>
                  <label htmlFor="sectionModalSearch" className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Section
                  </label>
                  <input
                    ref={sectionSearchRef}
                    id="sectionModalSearch"
                    type="search"
                    placeholder="Type to search (e.g. IT 101)"
                    autoComplete="off"
                    value={sectionQuery}
                    onChange={(e) => setSectionQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setSectionOpen(false);
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (filteredSections[0]) pickSection(filteredSections[0]);
                      }
                    }}
                    className="input-field relative bg-transparent text-sm sm:text-base"
                  />
                </div>
                <div role="listbox" className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-2xl">
                  {filteredSections.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="option"
                      aria-selected={sectionId === s.id}
                      onClick={() => pickSection(s)}
                      className={`block w-full text-left rounded-xl px-4 py-3 text-sm sm:text-base text-zinc-800 dark:text-zinc-100 hover:bg-blue-50 dark:hover:bg-zinc-800 ${
                        sectionId === s.id ? "bg-blue-50 dark:bg-zinc-800 font-semibold" : ""
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
                {filteredSections.length === 0 ? (
                  <p className="text-sm text-zinc-500">No section found</p>
                ) : null}
                <div className="flex justify-end gap-2 pt-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSectionOpen(false)}
                    className="px-4 py-2 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold"
                  >
                    OK
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* ---------- Full-screen review modal ---------- */}
          {reviewOpen ? (
            <div className="fixed inset-0 z-50">
              <div className="absolute inset-0 w-full h-full bg-white dark:bg-zinc-900 flex flex-col">
                <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 border-b border-zinc-200/60 dark:border-zinc-800/60 shrink-0">
                  <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white">Your Selections</h3>
                  <button
                    type="button"
                    onClick={() => setReviewOpen(false)}
                    aria-label="Close"
                    className="p-1.5 rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300"
                  >
                    <svg className="w-5 h-5 text-zinc-500 dark:text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  {positions.map((p) => {
                    const picked = p.candidates.find((c) => c.id === selections[p.id]);
                    return (
                      <div key={p.id} className="rounded-2xl p-4 ring-1 ring-zinc-200 dark:ring-zinc-800 bg-zinc-50 dark:bg-zinc-800/40 flex flex-col items-center text-center">
                        <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3">
                          {p.name}
                        </p>
                        {picked?.imagePath ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imageSrc(picked.imagePath)}
                            alt={picked.name}
                            className="w-36 h-36 sm:w-48 sm:h-48 lg:w-56 lg:h-56 rounded-2xl object-contain shadow-lg shadow-zinc-300/50 dark:shadow-zinc-900/50 mb-3"
                          />
                        ) : (
                          <div className="w-36 h-36 sm:w-48 sm:h-48 lg:w-56 lg:h-56 rounded-2xl bg-zinc-200 dark:bg-zinc-700 flex items-center justify-center mb-3">
                            <svg className="w-14 h-14 sm:w-16 sm:h-16 lg:w-20 lg:h-20 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          </div>
                        )}
                        <p className="font-bold text-zinc-900 dark:text-white">{picked ? picked.name : "—"}</p>
                        {picked?.partylist?.name ? (
                          <span
                            className="inline-block mt-2 text-[11px] font-semibold px-2 py-0.5"
                            style={{
                              backgroundColor: picked.partylist.badgeColor || "#1e40af",
                              color: picked.partylist.badgeTextColor || "#ffffff",
                              borderRadius: "8px",
                            }}
                          >
                            {picked.partylist.name}
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <div className="px-4 py-3 sm:px-6 sm:py-4 border-t border-zinc-200/60 dark:border-zinc-800/60 shrink-0 flex flex-col sm:flex-row gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={backToVoting}
                    className="btn-secondary flex-1 text-sm sm:text-lg py-2.5 sm:py-3"
                  >
                    Edit Selections
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewOpen(false)}
                    className="btn-primary flex-1 text-sm sm:text-lg py-2.5 sm:py-3"
                  >
                    OK
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
