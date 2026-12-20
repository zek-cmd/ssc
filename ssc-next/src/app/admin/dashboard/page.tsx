"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { swalFire } from "@/lib/swal";
import { useEscape } from "@/lib/use-escape";
import { useDebouncedValue } from "@/lib/use-debounce";
import AsciiCover from "@/components/ascii-cover";

/* Dashboard rebuilt from the old ThruFX snapshot: three stat cards that
   switch the panel in place, table + search + pagination per panel, the
   blue round + button and the Add/Edit modals. Data comes from the
   Next.js admin API instead of form posts, but the markup is the old one. */

type Section = "none" | "positions" | "candidates" | "partylists";
type Row = Record<string, any>;

const PER_PAGE = 10;

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  return res.json().catch(() => ({ success: false, error: "Request failed" }));
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <label className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">{label}</label>
      {children}
    </div>
  );
}

/* One labelled row inside a mobile card, same shape the old sessions.js used. */
function CardRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1.5">
      <span className="text-zinc-500 dark:text-zinc-400">{label}</span>
      <span className="text-right break-all text-zinc-700 dark:text-zinc-300">{value}</span>
    </div>
  );
}

export default function DashboardPage() {
  const [counts, setCounts] = useState({ positions: 0, candidates: 0, partylists: 0, votes: 0 });
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [canEdit, setCanEdit] = useState(false);

  const [section, setSection] = useState<Section>("none");
  const [rows, setRows] = useState<Record<Section, Row[]>>({ none: [], positions: [], candidates: [], partylists: [] });
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 300);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number[]>([]);

  const [modal, setModal] = useState<"position" | "candidate" | "partylist" | "controls" | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [switches, setSwitches] = useState<Record<string, number>>({});
  const [dragId, setDragId] = useState<number | null>(null);

  useEscape(modal !== null, () => setModal(null));

  /* Old dashboard.js: positions and partylists are reordered by dragging the
     handle, and the new sort order is saved straight away. */
  const sortable = (section === "positions" || section === "partylists") && canEdit && !debouncedQuery.trim();

  async function moveRow(fromId: number, toId: number) {
    const list = [...(rows[section] || [])];
    const from = list.findIndex((r) => Number(r.id) === fromId);
    const to = list.findIndex((r) => Number(r.id) === toId);
    if (from < 0 || to < 0 || from === to) return;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    const order = list.map((r, i) => ({ id: Number(r.id), sortOrder: i + 1 }));
    setRows((prev) => ({ ...prev, [section]: list.map((r, i) => ({ ...r, sortOrder: i + 1 })) }));
    const d = await api(`/api/admin/${section}`, { method: "POST", body: JSON.stringify({ action: "reorder", order }) });
    if (!d.success) {
      swalFire({ text: d.error || "Could not save the new order", icon: "error" });
      loadSection(section);
    }
  }

  const loadStats = useCallback(async () => {
    const d = await api("/api/admin/stats");
    if (!d.success) return;
    setCounts(d.data);
    setSwitches(d.data.settings || {});
  }, []);

  const loadSection = useCallback(async (s: Section) => {
    if (s === "none") return;
    const d = await api(`/api/admin/${s}`);
    if (d.success) setRows((prev) => ({ ...prev, [s]: d.data }));
    else toast.error(d.error || "Could not load data");
  }, []);

  useEffect(() => {
    loadStats();
    // The candidate modal needs both lists even while another panel is open.
    (async () => {
      const [p, pl] = await Promise.all([api("/api/admin/positions"), api("/api/admin/partylists")]);
      setRows((prev) => ({ ...prev, positions: p.success ? p.data : [], partylists: pl.success ? pl.data : [] }));
    })();
    // The sidebar's Voting Controls button asks this page to open the modal.
    const onControls = () => setModal("controls");
    window.addEventListener("ssc:voting-controls", onControls);
    fetch("/api/auth")
      .then((r) => r.json())
      .then((d) => {
        setIsSuperAdmin(d?.user?.role === "superadmin");
        setCanEdit(!!d?.user?.canEditInfo);
      })
      .catch(() => {});
    return () => window.removeEventListener("ssc:voting-controls", onControls);
  }, [loadStats]);

  useEffect(() => {
    if (section !== "none") loadSection(section);
    setQuery("");
    setPage(1);
    setSelected([]);
  }, [section, loadSection]);

  const filtered = useMemo(() => {
    const list = rows[section] || [];
    if (!debouncedQuery.trim()) return list;
    const q = debouncedQuery.toLowerCase();
    return list.filter((r) =>
      [r.name, r.username, r.description, r.platform, r.position?.name, r.partylist?.name]
        .filter(Boolean)
        .some((v: string) => String(v).toLowerCase().includes(q))
    );
  }, [rows, section, debouncedQuery]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const visible = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  function openModal(kind: "position" | "candidate" | "partylist", row?: Row) {
    /* A read-only admin (no can_edit_info) never gets the form open. */
    if (!canEdit) return;
    setEditing(row || null);
    setModal(kind);
    if (kind === "position") setForm({ name: row?.name || "", description: row?.description || "" });
    if (kind === "partylist")
      setForm({
        name: row?.name || "",
        description: row?.description || "",
        badgeColor: row?.badgeColor || "#1e40af",
        badgeTextColor: row?.badgeTextColor || "#ffffff",
      });
    if (kind === "candidate")
      setForm({
        name: row?.name || "",
        positionId: row?.positionId ? String(row.positionId) : "",
        partylistId: row?.partylistId ? String(row.partylistId) : "",
        platform: row?.platform || "",
        imagePath: row?.imagePath || "",
        isDefaultWinner: !!row?.isDefaultWinner,
      });
  }

  async function uploadCandidateImage(file: File | null) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      swalFire({ text: "Image must be less than 2MB", icon: "error" });
      return;
    }
    const fd = new FormData();
    fd.append("image", file);
    setUploading(true);
    const res = await fetch("/api/admin/candidates/upload", { method: "POST", body: fd })
      .then((r) => r.json())
      .catch(() => ({ success: false, error: "Upload failed" }));
    setUploading(false);
    if (!res.success) return swalFire({ text: res.error || "Upload failed", icon: "error" });
    setForm((f) => ({ ...f, imagePath: res.imagePath }));
    swalFire({ text: "Image uploaded", icon: "success", timer: 1200, showConfirmButton: false });
  }

  async function save(kind: "position" | "candidate" | "partylist") {
    /* Required fields, matching the old modal: no record may be saved half
       filled. The server refuses the same way if this is ever bypassed. */
    if (!String(form.name || "").trim())
      return swalFire({ text: "Name is required", icon: "error" });
    if (kind === "candidate" && !form.positionId)
      return swalFire({ text: "Please select a position", icon: "error" });
    if (kind === "candidate" && uploading)
      return swalFire({ text: "Please wait for the image upload to finish", icon: "error" });
    const endpoint = kind === "position" ? "positions" : kind === "candidate" ? "candidates" : "partylists";
    setSaving(true);
    const body: Record<string, any> = { ...form };
    if (editing?.id) body.id = editing.id;
    const d = await api(`/api/admin/${endpoint}`, { method: "POST", body: JSON.stringify(body) });
    setSaving(false);
    if (!d.success) return swalFire({ text: d.error || "Save failed", icon: "error" });
    swalFire({ text: editing ? "Updated" : "Created", icon: "success", timer: 1500, showConfirmButton: false });
    setModal(null);
    await Promise.all([loadSection(section), loadStats()]);
  }

  async function remove(kind: "positions" | "candidates" | "partylists", id: number) {
    const confirm = await swalFire({
      title: "Delete this record?",
      text: "This cannot be undone.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Delete",
    });
    if (!confirm.isConfirmed) return;
    const d = await api(`/api/admin/${kind}`, { method: "POST", body: JSON.stringify({ action: "delete", id }) });
    if (!d.success) return swalFire({ text: d.error || "Delete failed", icon: "error" });
    swalFire({ text: "Deleted", icon: "success", timer: 1500, showConfirmButton: false });
    await Promise.all([loadSection(section), loadStats()]);
  }

  async function bulkDelete() {
    if (section === "none" || selected.length === 0) return;
    const confirm = await swalFire({
      title: "Delete selected records?",
      text: `You are about to delete ${selected.length} record(s). This cannot be undone.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Delete",
    });
    if (!confirm.isConfirmed) return;
    const d = await api(`/api/admin/${section}`, {
      method: "POST",
      body: JSON.stringify({ action: "bulk-delete", ids: selected }),
    });
    if (!d.success) return swalFire({ text: d.error || "Delete failed", icon: "error" });
    swalFire({ text: "Deleted selected", icon: "success", timer: 1500, showConfirmButton: false });
    setSelected([]);
    await Promise.all([loadSection(section), loadStats()]);
  }

  async function toggleSwitch(key: string, value: boolean) {
    const next = { ...switches, [key]: value ? 1 : 0 };
    setSwitches(next);
    const d = await api("/api/admin/settings", { method: "POST", body: JSON.stringify({ [key]: value ? 1 : 0 }) });
    if (!d.success) {
      toast.error(d.error || "Could not save");
      loadStats();
    }
  }

  function statCard(title: string, key: Section, count: number) {
    return (
      <button
        type="button"
        onClick={() => setSection(key)}
        className="stat-card card-interactive group text-left"
      >
        <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{title}</p>
        <p className="text-4xl font-black tracking-[-0.04em] text-zinc-900 dark:text-white mt-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors duration-300">
          {count.toLocaleString()}
        </p>
        <p className="view-hint opacity-0 max-h-0 overflow-hidden group-hover:opacity-100 group-hover:max-h-8 transition-all duration-300 text-sm font-semibold text-blue-600 dark:text-blue-400">
          View
        </p>
      </button>
    );
  }

  const addLabel = section === "positions" ? "Position" : section === "candidates" ? "Candidate" : "Partylist";

  return (
    <>
      <div className="hidden lg:grid lg:grid-cols-3 gap-4 mb-8">
        {statCard("Positions", "positions", counts.positions)}
        {statCard("Candidates", "candidates", counts.candidates)}
        {statCard("Partylists", "partylists", counts.partylists)}
      </div>

      {section === "none" ? (
        <AsciiCover />
      ) : (
        <div>
          <div className="card">
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <div className="flex-1 w-full">
                <input
                  type="search"
                  placeholder={`Search ${addLabel.toLowerCase()}s...`}
                  autoComplete="off"
                  className="input-field w-full"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              {isSuperAdmin && canEdit ? (
                <button
                  onClick={bulkDelete}
                  className={`btn-secondary text-sm w-full sm:w-auto ${selected.length ? "" : "hidden"}`}
                >
                  Delete Selected
                </button>
              ) : null}
            </div>

            {/* Mobile cards (the old table was desktop only) */}
            <div className="lg:hidden space-y-3">
              {visible.length === 0 ? (
                <p className="text-center py-8 text-zinc-500 text-sm">No records found.</p>
              ) : (
                visible.map((row) => (
                  <div
                    key={row.id}
                    className="rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 bg-white dark:bg-zinc-900 p-4"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <p className="font-semibold text-zinc-900 dark:text-white">
                        {row.name}
                        {section === "candidates" && row.isDefaultWinner ? (
                          <span className="ml-2 px-2 py-0.5 rounded-md bg-amber-400 text-amber-950 text-[10px] font-black uppercase tracking-widest align-middle">
                            Winner
                          </span>
                        ) : null}
                      </p>
                      {isSuperAdmin && canEdit ? (
                        <input
                          type="checkbox"
                          className="rounded mt-1"
                          checked={selected.includes(Number(row.id))}
                          onChange={(e) =>
                            setSelected((prev) =>
                              e.target.checked
                                ? [...prev, Number(row.id)]
                                : prev.filter((id) => id !== Number(row.id))
                            )
                          }
                        />
                      ) : null}
                    </div>
                    <CardRow
                      label={section === "candidates" ? "Position" : "Description"}
                      value={section === "candidates" ? row.position?.name || "-" : row.description || "-"}
                    />
                    {section === "candidates" ? (
                      <CardRow label="Partylist" value={row.partylist?.name || "None"} />
                    ) : null}
                    <div className="mt-3 flex gap-3">
                      {canEdit ? (
                        <>
                          <button
                            onClick={() =>
                              openModal(
                                section === "positions" ? "position" : section === "candidates" ? "candidate" : "partylist",
                                row
                              )
                            }
                            className="flex-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => remove(section as "positions" | "candidates" | "partylists", Number(row.id))}
                            className="flex-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30"
                          >
                            Delete
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="overflow-x-auto hidden lg:block">
              <table className="w-full text-sm">
                <thead className="thead-desktop">
                  <tr className="border-b border-zinc-200/60 dark:border-zinc-800/60">
                    {isSuperAdmin && canEdit ? (
                      <th className="px-4 py-3 text-left">
                        <input
                          type="checkbox"
                          className="rounded"
                          checked={visible.length > 0 && visible.every((r) => selected.includes(Number(r.id)))}
                          onChange={(e) =>
                            setSelected(e.target.checked ? visible.map((r) => Number(r.id)) : [])
                          }
                        />
                      </th>
                    ) : null}
                    {sortable ? <th className="px-2 py-3 w-8" /> : null}
                    <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Name</th>
                    <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">
                      {section === "candidates" ? "Position" : "Description"}
                    </th>
                    {section === "candidates" ? (
                      <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Partylist</th>
                    ) : null}
                    {canEdit ? (
                      <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Actions</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {visible.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                        No records found.
                      </td>
                    </tr>
                  ) : (
                    visible.map((row) => (
                      <tr
                        key={row.id}
                        draggable={sortable}
                        onDragStart={() => setDragId(Number(row.id))}
                        onDragOver={(e) => sortable && e.preventDefault()}
                        onDrop={() => {
                          if (dragId !== null && dragId !== Number(row.id)) moveRow(dragId, Number(row.id));
                          setDragId(null);
                        }}
                        onDragEnd={() => setDragId(null)}
                        className={`border-b border-zinc-100 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 ${
                          dragId === Number(row.id) ? "opacity-40" : ""
                        }`}
                      >
                        {sortable ? (
                          <td className="px-2 py-3 cursor-grab active:cursor-grabbing text-zinc-400" title="Drag to reorder">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <circle cx="7" cy="4" r="1.6" /><circle cx="13" cy="4" r="1.6" />
                              <circle cx="7" cy="10" r="1.6" /><circle cx="13" cy="10" r="1.6" />
                              <circle cx="7" cy="16" r="1.6" /><circle cx="13" cy="16" r="1.6" />
                            </svg>
                          </td>
                        ) : null}
                        {isSuperAdmin && canEdit ? (
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              className="rounded"
                              checked={selected.includes(Number(row.id))}
                              onChange={(e) =>
                                setSelected((prev) =>
                                  e.target.checked
                                    ? [...prev, Number(row.id)]
                                    : prev.filter((id) => id !== Number(row.id))
                                )
                              }
                            />
                          </td>
                        ) : null}
                        <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-white">
                          {row.name}
                          {section === "candidates" && row.isDefaultWinner ? (
                            <span className="ml-2 px-2 py-0.5 rounded-md bg-amber-400 text-amber-950 text-[10px] font-black uppercase tracking-widest align-middle">
                              Winner
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400">
                          {section === "candidates" ? row.position?.name || "-" : row.description || "-"}
                        </td>
                        {section === "candidates" ? (
                          <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400">{row.partylist?.name || "None"}</td>
                        ) : null}
                        <td className="px-4 py-3">
                          {canEdit ? (
                            <div className="flex gap-2">
                              <button
                                onClick={() =>
                                  openModal(
                                    section === "positions" ? "position" : section === "candidates" ? "candidate" : "partylist",
                                    row
                                  )
                                }
                                className="text-xs font-semibold text-blue-600 hover:text-blue-500"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => remove(section as "positions" | "candidates" | "partylists", Number(row.id))}
                                className="text-xs font-semibold text-red-500 hover:text-red-400"
                              >
                                Delete
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-400 dark:text-zinc-500">Read only</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col items-start mt-4 pt-4 border-t border-zinc-200/60 dark:border-zinc-800/60 gap-2">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Showing {filtered.length ? (page - 1) * PER_PAGE + 1 : 0}–{Math.min(page * PER_PAGE, filtered.length)} of{" "}
                {filtered.length}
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

          {canEdit ? (
            <button
              id="dynamicAddBtn"
              onClick={() =>
                openModal(section === "positions" ? "position" : section === "candidates" ? "candidate" : "partylist")
              }
              className="fixed bottom-24 right-4 lg:bottom-8 lg:right-8 z-20 w-14 h-14 rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-600/40 active:scale-95 transition-all duration-300 flex items-center justify-center"
              aria-label={`Add ${addLabel}`}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
              </svg>
            </button>
          ) : null}
        </div>
      )}

      {/* Small screens: switch panels from the old bottom bar. */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 glass-strong border-t border-zinc-200/60 dark:border-zinc-800/60 z-30">
        <div className="flex justify-around py-1.5">
          {(
            [
              ["positions", "Positions", "M4 6h16M4 10h16M4 14h16M4 18h16"],
              ["candidates", "Candidates", "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"],
              ["partylists", "Partylists", "M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"],
            ] as const
          ).map(([key, label, path]) => (
            <button
              key={key}
              onClick={() => setSection(key as Section)}
              className="flex flex-col items-center px-1.5 py-0.5 text-[10px] text-zinc-500 dark:text-zinc-400 font-medium"
            >
              <svg className="w-4 h-4 mb-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={path} />
              </svg>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Add / edit modals, exactly the old shapes. */}
      {modal === "position" || modal === "partylist" ? (
        <div className="fixed inset-0 z-50">
          <div
            onClick={() => setModal(null)}
            className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm"
          />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full sm:max-w-md max-h-[100dvh] sm:max-h-[90dvh] bg-white dark:bg-zinc-900 rounded-none sm:rounded-3xl shadow-2xl shadow-zinc-500/20 ring-1 ring-zinc-200 dark:ring-zinc-800 flex flex-col">
            <div className="shrink-0 px-6 pt-6 pb-4">
              <h3 className="text-lg font-bold text-zinc-900 dark:text-white">
                {editing ? "Edit" : "Add"} {modal === "position" ? "Position" : "Partylist"}
              </h3>
            </div>
            <div className="flex-1 overflow-y-auto px-6">
              <Field label="Name">
                <input
                  type="text"
                  autoComplete="off"
                  required
                  className="input-field"
                  value={form.name || ""}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </Field>
              <Field label="Description">
                <textarea
                  rows={2}
                  className="input-field"
                  value={form.description || ""}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </Field>
              {modal === "partylist" ? (
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Badge colour">
                    <input
                      type="color"
                      className="input-field"
                      value={form.badgeColor || "#1e40af"}
                      onChange={(e) => setForm({ ...form, badgeColor: e.target.value })}
                    />
                  </Field>
                  <Field label="Badge text">
                    <input
                      type="color"
                      className="input-field"
                      value={form.badgeTextColor || "#ffffff"}
                      onChange={(e) => setForm({ ...form, badgeTextColor: e.target.value })}
                    />
                  </Field>
                </div>
              ) : null}
            </div>
            <div className="shrink-0 px-6 pb-6 pt-2 flex flex-col sm:flex-row justify-end gap-3">
              <button onClick={() => setModal(null)} className="btn-secondary w-full sm:w-auto">
                Cancel
              </button>
              <button
                onClick={() => save(modal)}
                disabled={saving}
                className="btn-primary w-full sm:w-auto"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {modal === "candidate" ? (
        <div className="fixed inset-0 z-50">
          <div onClick={() => setModal(null)} className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full sm:w-[80%] lg:w-[60%] max-h-[100dvh] sm:max-h-[90dvh] bg-white dark:bg-zinc-900 rounded-none sm:rounded-3xl shadow-2xl shadow-zinc-500/20 ring-1 ring-zinc-200 dark:ring-zinc-800 flex flex-col">
            <div className="shrink-0 px-6 pt-6 pb-4">
              <h3 className="text-lg font-bold text-zinc-900 dark:text-white">
                {editing ? "Edit" : "Add"} Candidate
              </h3>
            </div>
            <div className="flex-1 overflow-y-auto px-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Name">
                  <input
                    type="text"
                    autoComplete="off"
                    required
                    className="input-field"
                    value={form.name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </Field>
                <Field label="Position">
                  <select
                    className="input-field"
                    required
                    value={form.positionId || ""}
                    onChange={(e) => setForm({ ...form, positionId: e.target.value })}
                  >
                    <option value="">Select position</option>
                    {(rows.positions.length ? rows.positions : []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Partylist">
                  <select
                    className="input-field"
                    value={form.partylistId || ""}
                    onChange={(e) => setForm({ ...form, partylistId: e.target.value })}
                  >
                    <option value="">None</option>
                    {(rows.partylists.length ? rows.partylists : []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Image">
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    className="input-field"
                    onChange={(e) => uploadCandidateImage(e.target.files?.[0] || null)}
                  />
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    {uploading ? "Uploading…" : "Max file size: 2MB (JPG, PNG, or WebP)"}
                  </p>
                  {form.imagePath ? (
                    <div className="mt-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/candidate_images/${form.imagePath}`}
                        alt="Candidate"
                        className="w-20 h-20 rounded-full object-cover ring-1 ring-zinc-200/60 dark:ring-zinc-700/60"
                      />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, imagePath: "" })}
                        className="mt-2 block text-xs font-semibold text-red-500 hover:text-red-400 transition"
                      >
                        Remove Image
                      </button>
                    </div>
                  ) : null}
                </Field>
              </div>
              <Field label="Platform">
                <textarea
                  rows={2}
                  className="input-field"
                  value={form.platform || ""}
                  onChange={(e) => setForm({ ...form, platform: e.target.value })}
                />
              </Field>

              {/* A default winner locks the whole position on the ballot and is
                  pre-selected for every voter. Only one per position. */}
              <div className="mb-4 p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded"
                    checked={!!form.isDefaultWinner}
                    onChange={(e) => setForm({ ...form, isDefaultWinner: e.target.checked })}
                  />
                  <span>
                    <span className="block text-sm font-semibold text-zinc-900 dark:text-white">
                      Default Winner
                    </span>
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Marks this candidate as the fixed winner of the position. The position is locked on
                      the ballot and every voter gets this pick preselected.
                    </span>
                  </span>
                </label>
              </div>
            </div>
            <div className="shrink-0 px-6 pb-6 pt-2 flex flex-col sm:flex-row justify-end gap-3">
              <button onClick={() => setModal(null)} className="btn-secondary w-full sm:w-auto">
                Cancel
              </button>
              <button onClick={() => save("candidate")} disabled={saving} className="btn-primary w-full sm:w-auto">
                Save
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Voting Controls, opened from the sidebar button. */}
      {modal === "controls" ? (
        <div className="fixed inset-0 z-50">
          <div onClick={() => setModal(null)} className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full sm:w-[80%] sm:max-w-md bg-white dark:bg-zinc-900 rounded-none sm:rounded-3xl shadow-2xl shadow-zinc-500/20 ring-1 ring-zinc-200 dark:ring-zinc-800 flex flex-col max-h-[100dvh] sm:max-h-[85dvh]">
            <div className="flex items-center justify-between px-6 pt-6 pb-4 shrink-0">
              <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Voting Controls</h3>
              <button
                onClick={() => setModal(null)}
                className="p-1.5 rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300"
                aria-label="Close"
              >
                <svg className="w-5 h-5 text-zinc-500 dark:text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 pb-6 space-y-4">
              {[
                ["Login", "enable_login"],
                ["Voting", "enable_vote"],
                ["Guest Mode", "enable_guest"],
                ["Test Vote", "enable_test_vote"],
              ].map(([label, key]) => (
                <div
                  key={key}
                  className="flex items-center justify-between p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50"
                >
                  <span className="text-sm font-semibold text-zinc-900 dark:text-white">{label}</span>
                  <button
                    type="button"
                    onClick={() => toggleSwitch(key, !switches[key])}
                    className={`toggle-switch ${switches[key] ? "toggle-on" : ""}`}
                    aria-pressed={!!switches[key]}
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
