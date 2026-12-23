"use client";
import { useEffect, useMemo, useState } from "react";
import { useDebouncedValue } from "@/lib/use-debounce";

/* Ported from the original security_events view: search box, five column
   table, a row count line and page buttons under it. */
type Event = {
  id: string;
  createdAt: string;
  eventType: string;
  description: string;
  ipAddress: string | null;
  admin?: { username: string; name: string } | null;
};

const PER_PAGE = 10;

export default function SecurityEventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetch("/api/admin/events")
      .then((r) => r.json())
      .then((d) => setEvents(d.data || []))
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return events;
    return events.filter((e) =>
      [e.eventType, e.description, e.admin?.name, e.admin?.username, e.ipAddress]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [events, debouncedSearch]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const slice = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  return (
    <div className="card mb-6">
      <div className="mb-4">
        <input
          type="search"
          placeholder="Search security events..."
          autoComplete="off"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="input-field w-full"
        />
      </div>
      {/* Mobile cards */}
      <div className="lg:hidden space-y-3">
        {loading ? (
          <p className="text-center py-8 text-zinc-500 text-sm">Loading...</p>
        ) : slice.length === 0 ? (
          <p className="text-center py-8 text-zinc-500 text-sm">No security events found</p>
        ) : (
          slice.map((e) => (
            <div
              key={e.id}
              className="rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 bg-white dark:bg-zinc-900 p-4"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <p className="font-semibold text-zinc-900 dark:text-white">
                  {e.admin?.name || e.admin?.username || "-"}
                </p>
                <span className="badge-red">{e.eventType}</span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-zinc-500 dark:text-zinc-400">Date/Time</span>
                <span className="text-right text-zinc-700 dark:text-zinc-300">
                  {new Date(e.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-zinc-500 dark:text-zinc-400">Description</span>
                <span className="text-right break-all text-zinc-700 dark:text-zinc-300">{e.description}</span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-zinc-500 dark:text-zinc-400">IP Address</span>
                <span className="text-right text-zinc-700 dark:text-zinc-300">{e.ipAddress || "-"}</span>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="overflow-x-auto hidden lg:block">
        <table className="w-full text-sm">
          <thead className="thead-desktop">
            <tr className="border-b border-zinc-200/60 dark:border-zinc-800/60">
              <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Date/Time</th>
              <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Admin</th>
              <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Event Type</th>
              <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Description</th>
              <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">IP Address</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">Loading...</td>
              </tr>
            ) : slice.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">No security events found</td>
              </tr>
            ) : (
              slice.map((e) => (
                <tr key={e.id} className="border-b border-zinc-200/40 dark:border-zinc-800/40 last:border-0">
                  <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                    {new Date(e.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-zinc-900 dark:text-white font-medium">
                    {e.admin?.name || e.admin?.username || "-"}
                  </td>
                  <td className="px-4 py-3">
                    <span className="badge-red">{e.eventType}</span>
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{e.description}</td>
                  <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400 font-mono text-xs">
                    {e.ipAddress || "-"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col items-start mt-4 pt-4 border-t border-zinc-200/60 dark:border-zinc-800/60 gap-2">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {filtered.length === 0
            ? "No events"
            : `Showing ${(current - 1) * PER_PAGE + 1}-${Math.min(current * PER_PAGE, filtered.length)} of ${filtered.length}`}
        </p>
        <div className="flex gap-2 flex-wrap">
          {Array.from({ length: pages }, (_, i) => i + 1)
            .filter((n) => n === 1 || n === pages || Math.abs(n - current) <= 1)
            .map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                className={n === current ? "btn-primary text-sm px-3 py-1.5" : "btn-secondary text-sm px-3 py-1.5"}
              >
                {n}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
