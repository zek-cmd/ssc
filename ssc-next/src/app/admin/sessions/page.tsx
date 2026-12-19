"use client";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { swalFire } from "@/lib/swal";
import { useDebouncedValue } from "@/lib/use-debounce";

/* Sessions screen, rebuilt to the old system's table: Voter, Host name,
   IP address, Device, Browser, Last activity, Revoke. */

type SessionRow = {
  id: string;
  userType: string;
  userId?: number | null;
  ip?: string | null;
  lastActivity: string;
  userAgent?: string | null;
  host?: string | null;
  voter?: string | null;
};

function parseAgent(ua?: string | null) {
  const s = ua || "";
  let browser = "Unknown";
  if (/Edg\//.test(s)) browser = "Edge";
  else if (/OPR\/|Opera/.test(s)) browser = "Opera";
  else if (/Chrome\//.test(s)) browser = "Chrome";
  else if (/Firefox\//.test(s)) browser = "Firefox";
  else if (/Safari\//.test(s)) browser = "Safari";

  let device = "Desktop";
  if (/Android/i.test(s)) device = "Android";
  else if (/iPhone/i.test(s)) device = "iPhone";
  else if (/iPad/i.test(s)) device = "iPad";
  else if (/Mobile/i.test(s)) device = "Mobile";

  return { browser, device };
}

export default function SessionsPage() {
  const [rows, setRows] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);

  async function load() {
    setLoading(true);
    const d = await fetch("/api/admin/sessions").then((r) => r.json());
    setRows(d.data || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const shown = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.voter, r.userType, r.ip, r.userAgent, String(r.userId ?? "")]
        .some((v) => String(v || "").toLowerCase().includes(q)),
    );
  }, [rows, debouncedSearch]);

  async function revoke(id: string) {
    const ok = await swalFire({
      title: "Revoke this session?",
      text: "That user will be signed out.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Revoke",
      cancelButtonText: "Cancel",
    });
    if (!ok.isConfirmed) return;
    const res = await fetch("/api/admin/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke", id }),
    });
    const d = await res.json();
    if (!d.success) return toast.error(d.error || "Revoke failed");
    toast.success("Session revoked");
    load();
  }

  async function revokeAll() {
    if (!rows.length) return toast.error("No active sessions");
    const ok = await swalFire({
      title: "Revoke all sessions?",
      text: `Revoke all ${rows.length} session(s)? Every signed-in user will be logged out.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Revoke All",
      cancelButtonText: "Cancel",
    });
    if (!ok.isConfirmed) return;
    const res = await fetch("/api/admin/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke-all" }),
    });
    const d = await res.json();
    if (!d.success) return toast.error(d.error || "Revoke failed");
    toast.success("All sessions revoked");
    load();
  }

  return (
    <div className="card mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Active Sessions</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            id="revokeAllSessionsBtn"
            onClick={revokeAll}
            className="px-4 py-2 rounded-2xl text-sm font-semibold text-red-500 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all duration-300"
          >
            Revoke All
          </button>
          <button
            type="button"
            id="refreshSessionsBtn"
            onClick={load}
            className="px-4 py-2 rounded-2xl text-sm font-semibold text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all duration-300"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <input
          type="search"
          id="sessionsSearch"
          placeholder="Search voter, IP, or browser..."
          className="input-field flex-1"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="lg:hidden space-y-3">
        {loading ? (
          <p className="text-center py-8 text-zinc-500 text-sm">Loading...</p>
        ) : shown.length === 0 ? (
          <p className="text-center py-8 text-zinc-500 text-sm">No active sessions</p>
        ) : (
          shown.map((s) => {
            const { browser, device } = parseAgent(s.userAgent);
            return (
              <div key={s.id} className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                      {s.voter || `${s.userType} #${s.userId ?? "—"}`}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{s.ip || "—"}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => revoke(s.id)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all duration-300 shrink-0"
                  >
                    Revoke
                  </button>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {device} · {browser}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {new Date(s.lastActivity).toLocaleString()}
                </p>
              </div>
            );
          })
        )}
      </div>

      <div className="overflow-x-auto hidden lg:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200/60 dark:border-zinc-800/60">
              <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Voter</th>
              <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Host name</th>
              <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">IP address</th>
              <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Device</th>
              <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Browser</th>
              <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Last activity</th>
              <th className="px-4 py-3 text-right font-semibold text-zinc-500 dark:text-zinc-400">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-zinc-500">Loading...</td></tr>
            ) : shown.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-zinc-500">No active sessions</td></tr>
            ) : (
              shown.map((s) => {
                const { browser, device } = parseAgent(s.userAgent);
                return (
                  <tr key={s.id} className="border-b border-zinc-100 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors duration-200">
                    <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-white">
                      {s.voter || `${s.userType} #${s.userId ?? "—"}`}
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{s.host || "—"}</td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{s.ip || "—"}</td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{device}</td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{browser}</td>
                    <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      {new Date(s.lastActivity).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => revoke(s.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all duration-300"
                      >
                        Revoke
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col items-start mt-4 pt-4 border-t border-zinc-200/60 dark:border-zinc-800/60 gap-2">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {shown.length} of {rows.length} session(s)
        </p>
      </div>
    </div>
  );
}
