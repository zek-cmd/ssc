"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trash2 } from "lucide-react";

export default function LogsPage() {
  const [audit, setAudit] = useState<any[]>([]);
  const [security, setSecurity] = useState<any[]>([]);
  const [tab, setTab] = useState<"audit" | "security">("audit");

  async function load() {
    const d = await fetch("/api/admin/logs").then((r) => r.json());
    setAudit(d.data?.auditLogs || []); setSecurity(d.data?.securityEvents || []);
  }
  useEffect(() => { load(); }, []);

  async function clear() {
    if (!confirm("Clear all audit logs?")) return;
    const res = await fetch("/api/admin/logs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "clear" }) });
    const d = await res.json();
    if (d.success) { toast.success("Audit logs cleared"); load(); } else toast.error(d.error || "Clear failed");
  }

  const rows = tab === "audit" ? audit : security;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold flex-1">Audit &amp; Security Logs</h1>
        {tab === "audit" && <Button variant="destructive" size="sm" onClick={clear}><Trash2 className="w-4 h-4 mr-1" /> Clear audit logs</Button>}
      </div>
      <div className="flex gap-2">
        <Button variant={tab === "audit" ? "default" : "outline"} onClick={() => setTab("audit")}>Audit logs ({audit.length})</Button>
        <Button variant={tab === "security" ? "default" : "outline"} onClick={() => setTab("security")}>Security events ({security.length})</Button>
      </div>
      <Card><CardHeader className="pb-2"><CardTitle>{tab === "audit" ? "Admin actions" : "Security events"}</CardTitle></CardHeader>
        <CardContent>
          {rows.length === 0 ? <p className="text-sm text-zinc-500">Nothing recorded yet.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="text-left border-b"><th className="py-2 pr-3">When</th><th className="pr-3">Who</th><th className="pr-3">{tab === "audit" ? "Action" : "Type"}</th><th className="pr-3">Details</th><th>IP</th></tr></thead>
              <tbody>{rows.map((r: any) => (
                <tr key={r.id} className="border-b last:border-0 align-top">
                  <td className="py-2 pr-3 whitespace-nowrap">{new Date(r.createdAt).toLocaleString()}</td>
                  <td className="pr-3">{r.admin?.name || r.admin?.username || r.adminId}</td>
                  <td className="pr-3"><span className="px-2 py-0.5 rounded-full bg-zinc-200 dark:bg-zinc-800 text-xs font-semibold">{tab === "audit" ? `${r.action} · ${r.entityType}` : r.eventType}</span></td>
                  <td className="pr-3">{r.description}</td>
                  <td>{r.ipAddress || "—"}</td>
                </tr>))}
              </tbody>
            </table></div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
