"use client";
import { useEffect, useMemo, useState } from "react";
import { swalFire } from "@/lib/swal";
import { useEscape } from "@/lib/use-escape";
import { useDebouncedValue } from "@/lib/use-debounce";

/* Audit Logs, rebuilt to the old snapshot view: one card, a search box, the
   Date/Time → IP Address table, a "showing x of y" line with page buttons and
   the details modal with the old/new values. */

type AuditLog = {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValues?: string | null;
  newValues?: string | null;
  description?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  admin?: { username: string; name: string } | null;
};

const PER_PAGE = 10;

function exportCsv(rows: (string | number | null | undefined)[][], name: string) {
  const body = rows
    .map((r) => r.map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([body], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

function parsed(raw?: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
    return null;
  } catch {
    return null;
  }
}

/* Old Values / New Values: the readable pairs the snapshot showed, one card per
   field, red for the previous value and green for the new one. */
function ValuesBlock({
  raw,
  tone,
  label,
}: {
  raw?: string | null;
  tone: "old" | "new";
  label: string;
}) {
  const map = parsed(raw);
  const rows = map ? Object.entries(map) : [];
  const isNew = tone === "new";
  if (!rows.length) {
    return (
      <div>
        <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{label}</p>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{raw ? String(raw) : "-"}</p>
      </div>
    );
  }
  return (
    <div>
      <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{label}</p>
      <div className="mt-2 space-y-2">
        {rows.map(([field, value]) => (
          <div key={field} className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-3">
            <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1 break-words">{field}</p>
            <div
              className={`rounded-xl p-2 min-w-0 ${
                isNew ? "bg-green-50 dark:bg-green-950/30" : "bg-red-50 dark:bg-red-950/30"
              }`}
            >
              <p
                className={`text-[10px] font-semibold uppercase tracking-wider mb-0.5 ${
                  isNew ? "text-green-600 dark:text-green-400" : "text-red-500"
                }`}
              >
                {isNew ? "New" : "Old"}
              </p>
              <p className="text-sm text-zinc-900 dark:text-white break-words whitespace-pre-wrap">
                {value === null || value === undefined || value === "" ? "-" : String(value)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LogsPage() {
  const [audit, setAudit] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<AuditLog | null>(null);

  useEscape(!!detail, () => setDetail(null));

  async function load() {
    const d = await fetch("/api/admin/logs").then((r) => r.json());
    setAudit(d.data?.auditLogs || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  /* The old audit page kept Export CSV and Clear All Logs in its sidebar, and
     the phone menu carried the same two buttons, so both listen here. */
  useEffect(() => {
    const onExport = () => exportLogs();
    const onClear = () => clearLogs();
    window.addEventListener("ssc:logs-export", onExport);
    window.addEventListener("ssc:logs-clear", onClear);
    return () => {
      window.removeEventListener("ssc:logs-export", onExport);
      window.removeEventListener("ssc:logs-clear", onClear);
    };
  });

  const shown = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return audit;
    return audit.filter((l) =>
      [l.admin?.username, l.admin?.name, l.action, l.entityType, l.description, l.ipAddress]
        .some((v) => String(v || "").toLowerCase().includes(q))
    );
  }, [audit, debouncedSearch]);

  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const visible = shown.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  function exportLogs() {
    exportCsv(
      [
        ["Date/Time", "Admin", "Action", "Entity", "Description", "IP Address"],
        ...shown.map((l) => [
          new Date(l.createdAt).toLocaleString(),
          l.admin?.username || "",
          l.action,
          l.entityType,
          l.description || "",
          l.ipAddress || "",
        ]),
      ],
      `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`
    );
  }

  async function clearLogs() {
    const ok = await swalFire({
      title: "Clear all audit logs?",
      text: "This cannot be undone.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Clear All",
    });
    if (!ok.isConfirmed) return;
    const res = await fetch("/api/admin/logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "clear" }),
    });
    const d = await res.json();
    if (!d.success) return swalFire({ text: d.error || "Clear failed", icon: "error" });
    swalFire({ text: "Audit logs cleared", icon: "success", timer: 1500, showConfirmButton: false });
    load();
  }

  return (
    <>
      <div className="card mb-6">
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="flex-1 w-full">
            <input
              type="search"
              placeholder="Search logs..."
              autoComplete="off"
              className="input-field w-full"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        {/* Mobile cards */}
        <div className="lg:hidden space-y-3">
          {loading ? (
            <p className="text-center py-8 text-zinc-500 text-sm">Loading...</p>
          ) : visible.length === 0 ? (
            <p className="text-center py-8 text-zinc-500 text-sm">No audit logs found</p>
          ) : (
            visible.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setDetail(l)}
                className="w-full text-left rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 bg-white dark:bg-zinc-900 p-4"
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <p className="font-semibold text-zinc-900 dark:text-white">{l.admin?.username || "-"}</p>
                  <span className="badge-blue">{l.action}</span>
                </div>
                <div className="flex justify-between gap-3 py-1.5">
                  <span className="text-zinc-500 dark:text-zinc-400">Date/Time</span>
                  <span className="text-right text-zinc-700 dark:text-zinc-300">
                    {new Date(l.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between gap-3 py-1.5">
                  <span className="text-zinc-500 dark:text-zinc-400">Entity</span>
                  <span className="text-right text-zinc-700 dark:text-zinc-300">{l.entityType}</span>
                </div>
                <div className="flex justify-between gap-3 py-1.5">
                  <span className="text-zinc-500 dark:text-zinc-400">Description</span>
                  <span className="text-right break-all text-zinc-700 dark:text-zinc-300">{l.description || "-"}</span>
                </div>
                <div className="flex justify-between gap-3 py-1.5">
                  <span className="text-zinc-500 dark:text-zinc-400">IP Address</span>
                  <span className="text-right text-zinc-700 dark:text-zinc-300">{l.ipAddress || "-"}</span>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="overflow-x-auto hidden lg:block">
          <table className="w-full text-sm">
            <thead className="thead-desktop">
              <tr className="border-b border-zinc-200/60 dark:border-zinc-800/60">
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Date/Time</th>
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Admin</th>
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Action</th>
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Entity</th>
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Description</th>
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">IP Address</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                    Loading...
                  </td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                    No audit logs found
                  </td>
                </tr>
              ) : (
                visible.map((l) => (
                  <tr
                    key={l.id}
                    onClick={() => setDetail(l)}
                    className="border-b border-zinc-100 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors duration-200"
                  >
                    <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-white">
                      {l.admin?.username || "-"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="badge-blue">{l.action}</span>
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{l.entityType}</td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300 max-w-xs truncate">
                      {l.description || "-"}
                    </td>
                    <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400">{l.ipAddress || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col items-start mt-4 pt-4 border-t border-zinc-200/60 dark:border-zinc-800/60 gap-2">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Showing {shown.length ? (page - 1) * PER_PAGE + 1 : 0}–{Math.min(page * PER_PAGE, shown.length)} of{" "}
            {shown.length}
          </p>
          <div className="flex gap-2 flex-wrap">
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                onClick={() => setPage(n)}
                className={`px-3 py-1.5 rounded-xl text-sm font-semibold transition ${
                  n === page
                    ? "bg-blue-600 text-white"
                    : "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {detail ? (
        <div id="auditDetailModal" className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm" onClick={() => setDetail(null)} />
          <div className="absolute inset-0 w-full h-full bg-white dark:bg-zinc-900 flex flex-col sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-lg sm:h-auto sm:max-h-[80dvh] sm:rounded-3xl sm:shadow-2xl sm:shadow-zinc-500/20 sm:ring-1 sm:ring-zinc-200 dark:sm:ring-zinc-800">
            <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 border-b border-zinc-200/60 dark:border-zinc-800/60 shrink-0">
              <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white">Audit Log Details</h3>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="p-1.5 rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300"
                aria-label="Close"
              >
                <svg className="w-5 h-5 text-zinc-500 dark:text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6 space-y-4">
              <div>
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Date/Time</p>
                <p className="text-sm text-zinc-900 dark:text-white mt-1">
                  {new Date(detail.createdAt).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Admin</p>
                <p className="text-sm text-zinc-900 dark:text-white mt-1">
                  {detail.admin?.name || detail.admin?.username || "-"}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                  Action / Entity
                </p>
                <p className="text-sm text-zinc-900 dark:text-white mt-1">
                  {detail.action} → {detail.entityType} {detail.entityId ? `#${detail.entityId}` : ""}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                  Description
                </p>
                <p className="text-sm text-zinc-900 dark:text-white mt-1">{detail.description || "-"}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">IP Address</p>
                <p className="text-sm text-zinc-900 dark:text-white mt-1">{detail.ipAddress || "-"}</p>
              </div>
              <ValuesBlock raw={detail.oldValues} tone="old" label="Old Values" />
              <ValuesBlock raw={detail.newValues} tone="new" label="New Values" />
            </div>
            <div className="px-4 py-3 sm:px-6 sm:py-4 border-t border-zinc-200/60 dark:border-zinc-800/60 shrink-0">
              <button type="button" onClick={() => setDetail(null)} className="btn-secondary w-full">
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
