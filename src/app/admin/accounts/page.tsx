"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { swalFire } from "@/lib/swal";
import { useDebouncedValue } from "@/lib/use-debounce";
import { useEscape } from "@/lib/use-escape";

/* Accounts screen rebuilt from the old system: one table of users, a search
   box, bulk delete and an "Add User" popup with every permission checkbox and
   the password / confirm-password pair. */

type User = {
  id: number;
  username: string;
  name: string;
  role: string;
  enabled: boolean;
  createdAt?: string | null;
  canManageAuditLogs: boolean;
  canManageAccounts: boolean;
  canDeleteElection: boolean;
  canExportCsv: boolean;
  canEditInfo: boolean;
  canManageVote: boolean;
  canManageSessions: boolean;
  canModifyOwnPasswordOnly: boolean;
};

const BLANK: Omit<User, "id"> = {
  username: "",
  name: "",
  role: "voter",
  enabled: true,
  canManageAuditLogs: false,
  canManageAccounts: false,
  canDeleteElection: false,
  canExportCsv: false,
  canEditInfo: false,
  canManageVote: false,
  canManageSessions: false,
  canModifyOwnPasswordOnly: false,
};

const PERMS: [keyof User, string][] = [
  ["canManageAuditLogs", "Can Manage Audit Logs"],
  ["canManageAccounts", "Can Manage Accounts"],
  ["canDeleteElection", "Can Delete Election Data"],
  ["canExportCsv", "Can Export CSV"],
  ["canEditInfo", "Can Edit Info (Candidates / Positions / Partylist)"],
  ["canManageVote", "Can Manage Vote (Voting Controls)"],
  ["canManageSessions", "Can Manage Sessions (View and Revoke Sessions)"],
];

async function api(body?: unknown) {
  const res = await fetch("/api/admin/users", body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    : undefined);
  return res.json();
}

export default function AccountsPage() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [access, setAccess] = useState<"full" | "manage" | "password" | "none">("none");
  const [meId, setMeId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [selected, setSelected] = useState<number[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({ ...BLANK });
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEscape(open, () => setOpen(false));

  async function load() {
    const d = await api();
    if (d.success === false) {
      /* No account access at all: the server refuses, so send the admin back
         to the dashboard instead of showing an empty screen. */
      setLoading(false);
      router.replace("/admin/dashboard");
      return;
    }
    setUsers(d.data || []);
    if (d.access) setAccess(d.access);
    if (d.meId) setMeId(d.meId);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const shown = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.username, u.name, u.role].some((v) => String(v || "").toLowerCase().includes(q)),
    );
  }, [users, debouncedSearch]);

  function openAdd() {
    if (access !== "full") return;
    setEditing(null);
    setForm({ ...BLANK });
    setPassword("");
    setConfirmPassword("");
    setOpen(true);
  }

  function openEdit(u: User) {
    setEditing(u.id);
    setForm({ ...u, password: "" });
    setPassword("");
    setConfirmPassword("");
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (password || confirmPassword) {
      if (password.length < 8) return toast.error("Password must be at least 8 characters");
      if (password !== confirmPassword) return toast.error("Passwords do not match");
    }
    if (!editing && !password) return toast.error("Please enter a password");
    if (access === "password" && !password) return toast.error("Please enter a new password");
    if (access === "manage" && form.role === "superadmin") return toast.error("Role not allowed");
    setSaving(true);
    const payload = access === "password" ? { id: editing ?? undefined, password } : { ...form, id: editing ?? undefined, password: password || undefined };
    const d = await api(payload);
    setSaving(false);
    if (!d.success) return toast.error(d.error || "Save failed");
    toast.success(editing ? "Account updated" : "Account created");
    setOpen(false);
    load();
  }

  async function remove(id: number) {
    if (access !== "full" || id === meId) return;
    const ok = await swalFire({
      title: "Delete this account?",
      text: "This cannot be undone.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
    });
    if (!ok.isConfirmed) return;
    const d = await api({ action: "delete", id });
    if (!d.success) return toast.error(d.error || "Delete failed");
    toast.success("Account deleted");
    load();
  }

  async function bulkDelete() {
    if (selected.length === 0 || access !== "full") return;
    const ok = await swalFire({
      title: "Delete selected accounts?",
      text: `Delete ${selected.length} selected account(s)? This cannot be undone.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
    });
    if (!ok.isConfirmed) return;
    const d = await api({ action: "bulk-delete", ids: selected });
    if (!d.success) return toast.error(d.error || "Delete failed");
    toast.success("Accounts deleted");
    setSelected([]);
    load();
  }

  return (
    <>
      <div className="card mb-6">
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="flex-1 w-full">
            <input
              type="search"
              placeholder="Search users..."
              autoComplete="off"
              className="input-field w-full"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            type="button"
            onClick={bulkDelete}
            className={`btn-secondary text-sm w-full sm:w-auto ${selected.length && access === "full" ? "" : "hidden"}`}
          >
            Delete Selected
          </button>
        </div>

        {/* Mobile cards */}
        <div className="lg:hidden space-y-3">
          {loading ? (
            <p className="text-center py-8 text-zinc-500 text-sm">Loading...</p>
          ) : shown.length === 0 ? (
            <p className="text-center py-8 text-zinc-500 text-sm">No accounts found</p>
          ) : (
            shown.map((u) => (
              <div
                key={u.id}
                className="rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 bg-white dark:bg-zinc-900 p-4"
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-900 dark:text-white truncate">{u.username}</p>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 truncate">{u.name}</p>
                  </div>
                  {access === "full" ? (
                    <input
                      type="checkbox"
                      className="rounded accent-blue-600 cursor-pointer mt-1"
                      checked={selected.includes(u.id)}
                      onChange={(e) =>
                        setSelected((s) => (e.target.checked ? [...s, u.id] : s.filter((x) => x !== u.id)))
                      }
                    />
                  ) : null}
                </div>
                <div className="flex justify-between gap-3 py-1.5">
                  <span className="text-zinc-500 dark:text-zinc-400">Role</span>
                  <span className="badge-blue">{u.role}</span>
                </div>
                <div className="flex justify-between gap-3 py-1.5">
                  <span className="text-zinc-500 dark:text-zinc-400">Enabled</span>
                  {u.enabled ? <span className="badge-green">Yes</span> : <span className="badge-red">No</span>}
                </div>
                <div className="flex justify-between gap-3 py-1.5">
                  <span className="text-zinc-500 dark:text-zinc-400">Created</span>
                  <span className="text-right text-zinc-700 dark:text-zinc-300">
                    {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "-"}
                  </span>
                </div>
                <div className="mt-3 flex gap-3">
                  <button
                    type="button"
                    onClick={() => openEdit(u)}
                    className="flex-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30"
                  >
                    {access === "password" ? "Change Password" : "Edit"}
                  </button>
                  {access === "full" && u.id !== meId ? (
                    <button
                      type="button"
                      onClick={() => remove(u.id)}
                      className="flex-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30"
                    >
                      Delete
                    </button>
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
                <th className="px-4 py-3 text-left">
                  {access === "full" ? (
                    <input
                      type="checkbox"
                      className="rounded accent-blue-600 cursor-pointer"
                      checked={shown.length > 0 && selected.length === shown.length}
                      onChange={(e) => setSelected(e.target.checked ? shown.map((u) => u.id) : [])}
                    />
                  ) : null}
                </th>
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Username</th>
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Name</th>
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Role</th>
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Enabled</th>
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Created</th>
                <th className="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">Loading...</td>
                </tr>
              ) : shown.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">No accounts found</td>
                </tr>
              ) : (
                shown.map((u) => (
                  <tr key={u.id} className="border-b border-zinc-100 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                    <td className="px-4 py-3">
                      {access === "full" ? (
                        <input
                          type="checkbox"
                          className="rounded accent-blue-600 cursor-pointer"
                          checked={selected.includes(u.id)}
                          onChange={(e) =>
                            setSelected((s) => (e.target.checked ? [...s, u.id] : s.filter((x) => x !== u.id)))
                          }
                        />
                      ) : null}
                    </td>
                    <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-white">{u.username}</td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{u.name}</td>
                    <td className="px-4 py-3">
                      <span className="badge-blue">{u.role}</span>
                    </td>
                    <td className="px-4 py-3">
                      {u.enabled ? <span className="badge-green">Yes</span> : <span className="badge-red">No</span>}
                    </td>
                    <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-all duration-300"
                          aria-label="Edit"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        {access === "full" && u.id !== meId ? (
                          <button
                            type="button"
                            onClick={() => remove(u.id)}
                            className="p-1.5 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/30 text-red-500 transition-all duration-300"
                            aria-label="Delete"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col items-start mt-4 pt-4 border-t border-zinc-200/60 dark:border-zinc-800/60 gap-2">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {shown.length} of {users.length} account(s)
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={openAdd}
        id="addUserBtn"
        className={`fixed bottom-24 right-4 lg:bottom-8 lg:right-8 z-20 w-14 h-14 rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-600/40 active:scale-95 transition-all duration-300 items-center justify-center ${access === "full" ? "flex" : "hidden"}`}
        aria-label="Add user"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
        </svg>
      </button>

      {open ? (
        <div id="userModal" className="fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full sm:w-[calc(100%-2rem)] sm:max-w-md max-h-[100dvh] sm:max-h-[90dvh] bg-white dark:bg-zinc-900 rounded-none sm:rounded-3xl shadow-2xl shadow-zinc-500/20 ring-1 ring-zinc-200 dark:ring-zinc-800 flex flex-col">
            <div className="shrink-0 px-6 pt-6 pb-4">
              <h3 id="userModalTitle" className="text-lg font-bold text-zinc-900 dark:text-white">
                {access === "password" ? "Change Password" : editing ? "Edit User" : "Add User"}
              </h3>
            </div>

            <form id="userForm" onSubmit={save} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto px-6">
                <div className="mb-4">
                  <label htmlFor="userUsername" className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">Username</label>
                  <input
                    id="userUsername"
                    autoComplete="off"
                    required
                    readOnly={access === "password"}
                    className="input-field"
                    value={form.username as string}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                  />
                </div>

                <div className="mb-4">
                  <label htmlFor="userPassword" className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                    {editing ? "New Password" : "Password"}
                  </label>
                  <input
                    id="userPassword"
                    type="password"
                    autoComplete="new-password"
                    className="input-field"
                    placeholder={editing ? "Leave blank to keep current" : ""}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <div className="mb-4">
                  <label htmlFor="userConfirmPassword" className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">Confirm Password</label>
                  <input
                    id="userConfirmPassword"
                    type="password"
                    autoComplete="new-password"
                    className="input-field"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>

                {access === "password" ? null : (
                  <>
                    <div className="mb-4">
                      <label htmlFor="userName" className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">Name</label>
                      <input
                        id="userName"
                        autoComplete="off"
                        required
                        className="input-field"
                        value={form.name as string}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                      />
                    </div>

                    <div className="mb-4">
                      <label htmlFor="userRole" className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">Role</label>
                      <select
                        id="userRole"
                        className="input-field cursor-pointer"
                        value={form.role as string}
                        onChange={(e) => setForm({ ...form, role: e.target.value })}
                      >
                        <option value="voter">Voter</option>
                        <option value="admin">Admin</option>
                        {access === "full" ? <option value="superadmin">Superadmin</option> : null}
                      </select>
                    </div>

                    {PERMS.map(([key, label]) => (
                      <div className="mb-4" key={String(key)}>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            className="rounded accent-blue-600 cursor-pointer"
                            checked={!!form[key as string]}
                            onChange={(e) => setForm({ ...form, [key as string]: e.target.checked })}
                          />
                          <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{label}</span>
                        </label>
                      </div>
                    ))}

                    <div className="mb-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          className="rounded accent-blue-600 cursor-pointer"
                          checked={!!form.enabled}
                          onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                        />
                        <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Enabled</span>
                      </label>
                      <p className="text-xs text-zinc-500 mt-1">If unchecked, user cannot login</p>
                    </div>

                    <div className="mb-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          className="rounded accent-blue-600 cursor-pointer"
                          checked={!!form.canModifyOwnPasswordOnly}
                          onChange={(e) => setForm({ ...form, canModifyOwnPasswordOnly: e.target.checked })}
                        />
                        <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Can modify password</span>
                      </label>
                    </div>
                  </>
                )}
              </div>

              <div className="shrink-0 px-6 pb-6 pt-2 flex flex-col sm:flex-row justify-end gap-3">
                <button type="button" onClick={() => setOpen(false)} className="btn-secondary w-full sm:w-auto">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary w-full sm:w-auto">
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
