"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Vote, Layers, UserCheck, ScrollText, ShieldAlert } from "lucide-react";

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);
  useEffect(() => { fetch("/api/admin/stats").then((r) => r.json()).then((d) => setData(d.data)); }, []);
  const cards = [
    { label: "Votes cast", value: data?.votes, icon: Vote },
    { label: "Positions", value: data?.positions, icon: Layers },
    { label: "Candidates", value: data?.candidates, icon: UserCheck },
    { label: "Partylists", value: data?.partylists, icon: Users },
    { label: "Sections", value: data?.sections, icon: Layers },
    { label: "Accounts", value: data?.users, icon: Users },
    { label: "Audit logs", value: data?.auditLogs, icon: ScrollText },
    { label: "Security events", value: data?.securityEvents, icon: ShieldAlert },
  ];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-zinc-500">Live counts from the election database.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => (
          <Card key={label}><CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0"><CardTitle className="text-sm font-medium">{label}</CardTitle><Icon className="w-4 h-4 text-zinc-400" /></CardHeader><CardContent><div className="text-3xl font-bold">{value ?? "—"}</div></CardContent></Card>
        ))}
      </div>
      {data?.settings && (
        <Card><CardHeader><CardTitle>Election switches</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-2 text-sm">
          {[["Voting", data.settings.enable_vote], ["Login", data.settings.enable_login], ["Guest", data.settings.enable_guest], ["Site", data.settings.enable_site], ["Test vote", data.settings.enable_test_vote]].map(([k, v]) => (
            <span key={k as string} className={`px-3 py-1 rounded-full font-medium ${v ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"}`}>{k}: {v ? "ON" : "OFF"}</span>
          ))}
        </CardContent></Card>
      )}
    </div>
  );
}
