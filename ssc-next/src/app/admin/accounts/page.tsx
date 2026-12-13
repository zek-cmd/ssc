"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEntity, saveRow, deleteRow, RowActions, EntityCard } from "@/components/entity";
import { Plus } from "lucide-react";
import { toast } from "sonner";

const PERMS: [string, string][] = [
  ["canManageAuditLogs", "Audit logs"], ["canManageAccounts", "Accounts"], ["canDeleteElection", "Delete election"],
  ["canExportCsv", "Export CSV"], ["canEditInfo", "Edit info"], ["canManageVote", "Manage voting"], ["canManageSessions", "Sessions"],
];
const blank: any = { id: 0, username: "", name: "", password: "", role: "voter", enabled: true };

export default function AccountsPage() {
  const { rows, reload } = useEntity("users");
  const [form, setForm] = useState<any>({ ...blank });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try { await saveRow("users", { ...form, id: form.id || undefined }); setForm({ ...blank }); reload(); }
    catch (err: any) { toast.error(err.message); }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Account Management</h1>
      <p className="text-sm text-zinc-500 -mt-4">Voter and admin accounts. Leave the password blank when editing to keep the old one.</p>
      <EntityCard title={form.id ? "Edit account" : "New account"}>
        <form onSubmit={submit} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input className="max-w-56" placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required={!form.id} disabled={!!form.id} />
            <Input className="max-w-56" placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input className="max-w-56" type="password" placeholder={form.id ? "New password (blank = keep)" : "Password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required={!form.id} />
            <select className="h-9 rounded-md border bg-transparent px-2 text-sm" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="voter">Voter</option><option value="admin">Admin</option><option value="superadmin">Superadmin</option>
            </select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} /> Enabled</label>
            <Button type="submit"><Plus className="w-4 h-4 mr-1" />{form.id ? "Update" : "Create"}</Button>
            {form.id && <Button type="button" variant="outline" onClick={() => setForm({ ...blank })}>Cancel edit</Button>}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {PERMS.map(([key, label]) => (
              <label key={key} className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={!!form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} /> {label}</label>
            ))}
          </div>
        </form>
      </EntityCard>
      <EntityCard title="Accounts">
        {rows.length === 0 ? <p className="text-sm text-zinc-500">No accounts yet.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left border-b"><th className="py-2 pr-3">Username</th><th className="pr-3">Name</th><th className="pr-3">Role</th><th className="pr-3">Enabled</th><th /></tr></thead>
            <tbody>{rows.map((r: any) => (
              <tr key={r.id} className="border-b last:border-0">
                <td className="py-2 pr-3 font-medium">{r.username}</td><td className="pr-3">{r.name}</td>
                <td className="pr-3"><span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-xs font-semibold">{r.role}</span></td>
                <td className="pr-3">{r.enabled ? "Yes" : "No"}</td>
                <td><RowActions onEdit={() => setForm({ ...blank, ...r, password: "" })} onDelete={async () => { if (await deleteRow("users", r.id)) reload(); }} /></td>
              </tr>))}
            </tbody>
          </table></div>
        )}
      </EntityCard>
    </div>
  );
}
