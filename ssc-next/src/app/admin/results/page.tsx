"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Chart from "chart.js/auto";
import ScrollTopFab from "@/components/scroll-top-fab";
import { confirmByTyping, swalFire } from "@/lib/swal";
import { useEscape } from "@/lib/use-escape";
import { useDebouncedValue } from "@/lib/use-debounce";

/* Chart.js draws its labels on a canvas, which does not inherit the page font,
   so the same Montserrat stack is set once for every chart. */
Chart.defaults.font.family =
  "'Montserrat', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
Chart.defaults.font.weight = 600;

/* Old results screen: the page opens with the results HIDDEN, and the sidebar
   "Hide / Show Results" button asks for the admin password before revealing
   them (results.js togglePrivacy + promptForPassword). Opening the page does
   not ask for a password. */

type CandidateRow = {
  candidateId: number;
  name: string;
  partylist: string | null;
  partylistColor: string;
  partylistTextColor: string;
  imagePath: string | null;
  votes: number;
  isWinning: boolean;
};
type PositionRow = { positionId: number; position: string; candidates: CandidateRow[] };

const REFRESH_MS = 30000;
const BAR_COLORS = ["#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16", "#f97316", "#6366f1"];

/* The old promptForPassword(): asks again after a wrong password. */
async function askPassword(): Promise<boolean> {
  let attempt = 0;
  while (attempt < 3) {
    const res = await swalFire({
      title: "Verify Password",
      text: "Enter your current password to show the election results.",
      input: "password",
      inputPlaceholder: "Enter password",
      inputAttributes: { autocomplete: "current-password" },
      showCancelButton: true,
      confirmButtonText: "Verify",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#2563eb",
    });
    if (!res.isConfirmed) return false;
    const password = String(res.value || "");
    if (!password) continue;
    const check = await fetch("/api/admin/verify-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    })
      .then((r) => r.json())
      .catch(() => ({ success: false, error: "Unable to verify your password. Please try again." }));
    if (check.success) return true;
    attempt += 1;
    await swalFire({ text: check.error || "Incorrect password.", icon: "error" });
  }
  return false;
}

/* One bar chart per position, like results.js initChart (horizontal bars,
   colours taken from the partylist badge colour when it has one). */
function PositionChart({ position, hidden }: { position: PositionRow; hidden: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  /* A signature of the numbers only, so a poll that brings the same tally back
     leaves the chart alone and the bars never flash. */
  const sig = position.candidates.map((c) => `${c.candidateId}:${c.votes}`).join(",");
  const sigRef = useRef(sig);

  useEffect(() => {
    if (hidden || !canvasRef.current) return;
    if (chartRef.current) return;
    const cands = position.candidates;
    chartRef.current = new Chart(canvasRef.current, {
      type: "bar",
      data: {
        labels: cands.map((c) => (c.name.length > 20 ? `${c.name.slice(0, 20)}...` : c.name)),
        datasets: [
          {
            label: "Votes",
            data: cands.map((c) => c.votes),
            backgroundColor: cands.map((c, i) => c.partylistColor || BAR_COLORS[i % BAR_COLORS.length]),
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 400 },
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0 } },
        },
      },
    });
    sigRef.current = sig;
  }, [position, hidden, sig]);

  /* Votes changed: push the new numbers into the live chart. */
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || hidden) return;
    if (sigRef.current === sig) return;
    const cands = position.candidates;
    chart.data.labels = cands.map((c) => (c.name.length > 20 ? `${c.name.slice(0, 20)}...` : c.name));
    chart.data.datasets[0].data = cands.map((c) => c.votes);
    chart.data.datasets[0].backgroundColor = cands.map(
      (c, i) => c.partylistColor || BAR_COLORS[i % BAR_COLORS.length],
    );
    chart.update("none");
    sigRef.current = sig;
  }, [position, hidden, sig]);

  /* Hide or unmount: drop the chart so it can be built again with the key. */
  useEffect(() => {
    if (!hidden) return;
    chartRef.current?.destroy();
    chartRef.current = null;
  }, [hidden]);

  useEffect(() => {
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [position.positionId]);

  if (hidden) {
    return (
      <p className="text-sm text-zinc-500 dark:text-zinc-400 text-center py-8">HIDDEN</p>
    );
  }
  return (
    <div style={{ height: 220 }}>
      <canvas ref={canvasRef} />
    </div>
  );
}

type LookupVoter = {
  voterIdentifier: string;
  voterName: string;
  email: string;
  votedAt: string;
};
type LookupDetail = {
  voterIdentifier: string;
  voterName: string;
  email: string;
  votedAt: string;
  positions: {
    positionId: number;
    positionName: string;
    candidateName: string;
    imagePath: string | null;
    partylistName: string | null;
    partylistColor: string;
    partylistTextColor: string;
  }[];
};
type LookupSection = { id: number; name: string; voterCount: number };

export default function ResultsPage() {
  const [data, setData] = useState<PositionRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  /* HIDDEN is the starting state, matching the old sessionStorage default. */
  const [hidden, setHidden] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [updated, setUpdated] = useState<string>("");

  /* ===== Vote Lookup (the old sidebar search panel) ===== */
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupTab, setLookupTab] = useState<"name" | "section">("name");
  const [lookupQuery, setLookupQuery] = useState("");
  const debouncedLookup = useDebouncedValue(lookupQuery, 300);
  const [lookupResults, setLookupResults] = useState<LookupVoter[] | null>(null);
  const [lookupSections, setLookupSections] = useState<LookupSection[]>([]);
  const [lookupSectionId, setLookupSectionId] = useState<number>(0);
  const [lookupDetail, setLookupDetail] = useState<LookupDetail | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);

  useEscape(lookupOpen, () => setLookupOpen(false));

  const load = useCallback(async () => {
    const d = await fetch("/api/admin/results").then((r) => r.json());
    setData(d.data || []);
    setTotal(d.totalVotes || 0);
    setUpdated(new Date().toLocaleTimeString());
    setLoading(false);
  }, []);

  /* Hide is immediate; Show asks for the password first, like the old system. */
  const togglePrivacy = useCallback(async () => {
    if (!hidden) {
      setHidden(true);
      return;
    }
    if (await askPassword()) setHidden(false);
  }, [hidden]);

  const exportCsv = useCallback(() => {
    const lines = ["Position,Candidate,Partylist,Votes"];
    for (const p of data)
      for (const c of p.candidates)
        lines.push(
          [p.position, c.name, c.partylist, c.votes]
            .map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`)
            .join(","),
        );
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `election-results-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }, [data]);

  const deleteAll = useCallback(async () => {
    if (!(await confirmByTyping("DELETE"))) return;
    const res = await fetch("/api/admin/results", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete-all" }),
    });
    const d = await res.json();
    if (!d.success) {
      swalFire({ text: d.error || "Delete failed", icon: "error" });
      return;
    }
    swalFire({ text: "All votes deleted", icon: "success", timer: 2000, showConfirmButton: false });
    load();
  }, [load]);

  /* Search voters by name or email once the typing pauses. */
  useEffect(() => {
    if (!lookupOpen || lookupTab !== "name") return;
    const q = debouncedLookup.trim();
    if (q.length < 2) {
      setLookupResults(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/admin/votes?q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setLookupResults(d.success ? d.data || [] : []);
      })
      .catch(() => {
        if (!cancelled) setLookupResults([]);
      });
    return () => {
      cancelled = true;
    };
  }, [lookupOpen, lookupTab, debouncedLookup]);

  /* Sections with their voter counts, loaded when the modal opens. */
  useEffect(() => {
    if (!lookupOpen) return;
    fetch("/api/admin/votes?mode=sections")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setLookupSections(d.data || []);
      })
      .catch(() => {});
  }, [lookupOpen]);

  useEffect(() => {
    if (!lookupOpen || lookupTab !== "section" || !lookupSectionId) return;
    let cancelled = false;
    setLookupBusy(true);
    fetch(`/api/admin/votes?section_id=${lookupSectionId}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setLookupResults(d.success ? d.data || [] : []);
      })
      .catch(() => {
        if (!cancelled) setLookupResults([]);
      })
      .finally(() => {
        if (!cancelled) setLookupBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lookupOpen, lookupTab, lookupSectionId]);

  const openLookupDetail = useCallback(async (voterId: string) => {
    setLookupBusy(true);
    const d = await fetch(`/api/admin/votes?mode=detail&voter_id=${encodeURIComponent(voterId)}`)
      .then((r) => r.json())
      .catch(() => ({ success: false }));
    setLookupBusy(false);
    if (!d.success) return swalFire({ text: d.error || "Vote not found", icon: "error" });
    setLookupDetail(d.data);
  }, []);

  const openLookup = useCallback(() => {
    setLookupOpen(true);
    setLookupDetail(null);
    setLookupQuery("");
    setLookupResults(null);
    setLookupTab("name");
    setLookupSectionId(0);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /* Keep the sidebar button label in step with the page. */
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("ssc:results-hidden-state", { detail: hidden }));
  }, [hidden]);

  /* Auto-refresh state is reported the same way so the sidebar button can turn
     green while refresh is running. */
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("ssc:results-refresh-state", { detail: autoRefresh }));
  }, [autoRefresh]);

  /* Turning auto-refresh back on fetches right away, so the "Updated" time
     visibly moves and the user knows it refreshed. */
  useEffect(() => {
    if (!autoRefresh) return;
    void load();
    const id = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [autoRefresh, load]);

  /* The sidebar and the phone bottom bar both drive these through events. */
  useEffect(() => {
    const onToggleHidden = () => void togglePrivacy();
    const onToggleRefresh = () => setAutoRefresh((v) => !v);
    const onExport = () => exportCsv();
    const onDelete = () => void deleteAll();
    window.addEventListener("ssc:results-toggle-hidden", onToggleHidden);
    window.addEventListener("ssc:results-toggle-refresh", onToggleRefresh);
    window.addEventListener("ssc:results-export", onExport);
    window.addEventListener("ssc:results-delete", onDelete);
    window.addEventListener("ssc:results-lookup", openLookup);
    return () => {
      window.removeEventListener("ssc:results-toggle-hidden", onToggleHidden);
      window.removeEventListener("ssc:results-toggle-refresh", onToggleRefresh);
      window.removeEventListener("ssc:results-export", onExport);
      window.removeEventListener("ssc:results-delete", onDelete);
      window.removeEventListener("ssc:results-lookup", openLookup);
    };
  }, [togglePrivacy, exportCsv, deleteAll, openLookup]);

  return (
    <div>
      <div className="card-interactive mb-6">
        <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Total Votes</p>
        <p className="text-4xl font-black tracking-[-0.04em] text-zinc-900 dark:text-white mt-2">
          {loading ? "-" : hidden ? "******" : total.toLocaleString()}
        </p>
        <p id="lastUpdated" className="text-xs text-zinc-500 dark:text-zinc-400 font-medium mt-2">
          {updated ? `Updated: ${updated}` : ""}
        </p>
      </div>

      <div id="resultsContainer" className="space-y-4 sm:space-y-6">
        {loading ? (
          <div className="card text-center py-12">
            <p className="text-zinc-500">Loading results...</p>
          </div>
        ) : data.length === 0 ? (
          <div className="card text-center py-12">
            <p className="text-zinc-500">No results available</p>
          </div>
        ) : (
          data.map((p) => (
            <div key={p.positionId} className="card">
              <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-4 pb-2 border-b border-zinc-200/60 dark:border-zinc-800/60 flex items-baseline justify-between gap-3">
                <span>{p.position}</span>
              </h3>

              {p.candidates.length === 0 ? (
                <p className="text-zinc-500 text-sm">No candidates</p>
              ) : (
                <>
                  <div className="mb-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/40 p-3">
                    <PositionChart position={p} hidden={hidden} />
                  </div>

                  {/* Two candidates per row, with their photo and vote count. */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {p.candidates.map((c) => (
                      <div
                        key={c.candidateId}
                        className="flex flex-col items-center text-center gap-3 p-4 bg-white dark:bg-zinc-900 rounded-2xl shadow-sm ring-1 ring-zinc-200 dark:ring-zinc-800"
                      >
                        <div className="w-[300px] h-[300px] max-w-full overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                          {c.imagePath ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={`/candidate_images/${c.imagePath}`}
                              alt={c.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <svg className="w-16 h-16 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 flex flex-col items-center text-center gap-2">
                          <span className="font-semibold text-zinc-900 dark:text-white text-base md:text-lg">
                            {c.name}
                          </span>
                          {c.partylist ? (
                            <span
                              className="text-sm self-center border border-zinc-300 dark:border-zinc-600 rounded-lg px-[6px] py-[2px] inline-block"
                              style={{ backgroundColor: c.partylistColor, color: c.partylistTextColor }}
                            >
                              {c.partylist}
                            </span>
                          ) : null}
                          {c.isWinning && !hidden ? (
                            <span className="mx-auto w-fit min-w-[7ch] text-xs font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-700 dark:text-amber-300 border border-amber-300/40">
                              winning
                            </span>
                          ) : null}
                          <span className="text-base md:text-lg font-semibold text-zinc-900 dark:text-white">
                            {hidden ? "******" : `${c.votes} vote${c.votes === 1 ? "" : "s"}`}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          ))
        )}
      </div>

      {/* Vote Lookup: the old search panel with its two tabs and the ballot view. */}
      {lookupOpen ? (
        <div id="voteLookupModal" className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm" onClick={() => setLookupOpen(false)} />
          <div className="absolute inset-0 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 w-full sm:w-[90vw] sm:max-w-2xl bg-white dark:bg-zinc-900 h-full sm:max-h-[85dvh] sm:rounded-3xl shadow-2xl shadow-zinc-500/20 ring-1 ring-zinc-200 dark:ring-zinc-800 flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 sm:px-5 sm:py-4 border-b border-zinc-200/60 dark:border-zinc-800/60 shrink-0">
              <div className="flex items-center space-x-2 sm:space-x-3">
                {lookupDetail ? (
                  <button
                    type="button"
                    onClick={() => setLookupDetail(null)}
                    className="p-1.5 rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300"
                    aria-label="Back"
                  >
                    <svg className="w-5 h-5 text-zinc-500 dark:text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                ) : null}
                <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white">
                  {lookupDetail ? "Vote Details" : "Vote Lookup"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLookupOpen(false)}
                className="p-1.5 rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300"
                aria-label="Close"
              >
                <svg className="w-5 h-5 text-zinc-500 dark:text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
              {lookupDetail ? (
                <div>
                  <div className="mb-4 p-3 sm:p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white">{lookupDetail.voterName}</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">{lookupDetail.voterIdentifier}</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                      Email: {lookupDetail.email}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Voted: {lookupDetail.votedAt}</p>
                  </div>
                  <div className="space-y-2 sm:space-y-3">
                    {lookupDetail.positions.map((pos) => (
                      <div
                        key={pos.positionId}
                        className="flex items-start gap-2 sm:gap-3 p-2.5 sm:p-3 rounded-xl border border-zinc-100 dark:border-zinc-800"
                      >
                        {pos.imagePath ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={`/candidate_images/${pos.imagePath}`}
                            alt={pos.candidateName}
                            className="w-10 h-10 sm:w-12 sm:h-12 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 shrink-0 flex items-center justify-center">
                            <svg className="w-4 h-4 sm:w-5 sm:h-5 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                            {pos.positionName}
                          </p>
                          <p className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white">
                            {pos.candidateName}
                          </p>
                          {pos.partylistName ? (
                            <span
                              className="text-[10px] sm:text-[11px] mt-1 inline-block rounded-lg px-2 py-1"
                              style={{ backgroundColor: pos.partylistColor, color: pos.partylistTextColor }}
                            >
                              {pos.partylistName}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex gap-2 mb-4 p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-800">
                    <button
                      type="button"
                      onClick={() => {
                        setLookupTab("name");
                        setLookupResults(null);
                        setLookupSectionId(0);
                      }}
                      className={`flex-1 py-2 text-sm font-semibold rounded-xl transition ${
                        lookupTab === "name"
                          ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-sm"
                          : "text-zinc-500 dark:text-zinc-400"
                      }`}
                    >
                      Name and Email
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLookupTab("section");
                        setLookupResults(null);
                      }}
                      className={`flex-1 py-2 text-sm font-semibold rounded-xl transition ${
                        lookupTab === "section"
                          ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-sm"
                          : "text-zinc-500 dark:text-zinc-400"
                      }`}
                    >
                      Section
                    </button>
                  </div>

                  {lookupTab === "name" ? (
                    <input
                      type="search"
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                      placeholder="Type a name or email..."
                      autoComplete="off"
                      className="input-field w-full mb-4"
                    />
                  ) : (
                    <select
                      value={lookupSectionId}
                      onChange={(e) => setLookupSectionId(Number(e.target.value))}
                      className="input-field w-full mb-4"
                    >
                      <option value={0}>Choose a section</option>
                      {lookupSections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.voterCount})
                        </option>
                      ))}
                    </select>
                  )}

                  {lookupBusy ? (
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 text-center py-8">Loading...</p>
                  ) : !lookupResults ? (
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 text-center py-8">
                      {lookupTab === "name" ? "Type a name or email to search" : "Choose a section to see its voters"}
                    </p>
                  ) : lookupResults.length === 0 ? (
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 text-center py-8">No results found</p>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs text-zinc-400 dark:text-zinc-500 px-2 pb-1">
                        {lookupResults.length} result{lookupResults.length !== 1 ? "s" : ""}
                        {lookupTab === "name" && lookupResults.length === 20 ? " (max 20 shown)" : ""}
                      </p>
                      {lookupResults.map((v) => (
                        <button
                          key={v.voterIdentifier}
                          type="button"
                          onClick={() => openLookupDetail(v.voterIdentifier)}
                          className="w-full text-left px-3 py-2.5 sm:px-4 sm:py-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors duration-200 border border-zinc-100 dark:border-zinc-800"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-zinc-900 dark:text-white">{v.voterName}</p>
                            <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 shrink-0">
                              #{v.voterIdentifier ? v.voterIdentifier.slice(0, 8) : "—"}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{v.email}</p>
                          <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-1">{v.votedAt}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <ScrollTopFab />
    </div>
  );
}
