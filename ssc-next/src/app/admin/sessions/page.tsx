"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RefreshCw, Ban } from "lucide-react";

const SWITCHES: [string, string][] = [
  ["enable_vote", "Voting open"], ["enable_login", "Voter login open"], ["enable_guest", "Guest access"],
  ["enable_site", "Site open"], ["enable_test_vote", "Test vote mode"],
];

export default function SessionsSettingsPage() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);

  async function load() {
    const [s, st] = await Promise.all([
      fetch("/api/admin/sessions").then((r) => r.json()),
      fetch("/api/admin/settings").then((r) => r.json()),
    ]);
    setSessions(s.data || []); setSettings(st.data || null);
  }
  useEffect(() => { load(); }, []);

  async function toggle(key: string, value: boolean) {
    const prev = settings;
    setSettings({ ...settings, [key]: value ? 1 : 0 });
    const res = await fetch("/api/admin/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [key]: value }) });
    const d = await res.json();
    if (!d.success) { setSettings(prev); toast.error(d.error || "Update failed"); }
    else toast.success("Setting saved");
  }

  async function revoke(id: string) {
    if (!confirm("Revoke this session? That user will be signed out (for PHP-system sessions).")) return;
    await fetch("/api/admin/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "revoke", id }) });
    toast.success("Session revoked"); load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Sessions &amp; Election Settings</h1>
      <Card>
        <CardHeader className="pb-2"><CardTitle>Election switches</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {!settings ? <p className="text-sm text-zinc-500">Loading…</p> : SWITCHES.map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-4 py-1">
              <span className="text-sm font-medium">{label}</span>
              <input type="checkbox" className="w-5 h-5 accent-blue-700" checked={!!settings[key]} onChange={(e) => toggle(key, e.target.checked)} />
            </label>
          ))}
          <p className="text-xs text-zinc-500 pt-1">Test vote mode records votes as “TEST VOTE” without name, email or section, like the PHP system.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
          <CardTitle>Recorded sessions</CardTitle>
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="w-4 h-4 mr-1" /> Refresh</Button>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? <p className="text-sm text-zinc-500">No recorded sessions. (New Next.js logins use secure cookies; this list shows sessions stored in the database table.)</p> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="text-left border-b"><th className="py-2 pr-3">Type</th><th className="pr-3">User ID</th><th className="pr-3">IP</th><th className="pr-3">Last active</th><th className="pr-3">Device</th><th /></tr></thead>
              <tbody>{sessions.map((s) => (
                <tr key={s.id} className="border-b last:border-0 align-top">
                  <td className="py-2 pr-3">{s.userType}</td><td className="pr-3">{s.userId ?? "—"}</td><td className="pr-3">{s.ip || "—"}</td>
                  <td className="pr-3 whitespace-nowrap">{new Date(s.lastActivity).toLocaleString()}</td><td className="pr-3 max-w-56 truncate">{s.userAgent || "—"}</td>
                  <td><Button variant="ghost" size="sm" className="text-red-600" onClick={() => revoke(s.id)}><Ban className="w-4 h-4 mr-1" /> Revoke</Button></td>
                </tr>))}
              </tbody>
            </table></div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
