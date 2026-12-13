"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Download, Trash2, RefreshCw } from "lucide-react";

export default function ResultsPage() {
  const [data, setData] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const d = await fetch("/api/admin/results").then((r) => r.json());
    setData(d.data || []); setTotal(d.totalVotes || 0); setLoading(false);
  }
  useEffect(() => { load(); }, []);

  function exportCsv() {
    const lines = ["Position,Candidate,Partylist,Votes"];
    for (const p of data) for (const c of p.candidates) lines.push([p.position, c.name, c.partylist, c.votes].map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","));
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `election-results-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(a.href);
  }

  async function deleteAll() {
    if (!confirm("Delete ALL votes? This cannot be undone.")) return;
    const res = await fetch("/api/admin/results", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete-all" }) });
    const d = await res.json();
    if (!d.success) return toast.error(d.error || "Delete failed");
    toast.success("All votes deleted"); load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-40">
          <h1 className="text-2xl font-bold">Results</h1>
          <p className="text-sm text-zinc-500">{total} vote{total === 1 ? "" : "s"} cast</p>
        </div>
        <Button variant="outline" onClick={load}><RefreshCw className="w-4 h-4 mr-1" /> Refresh</Button>
        <Button variant="outline" onClick={exportCsv}><Download className="w-4 h-4 mr-1" /> Export CSV</Button>
        <Button variant="destructive" onClick={deleteAll}><Trash2 className="w-4 h-4 mr-1" /> Delete all votes</Button>
      </div>
      {loading ? <p>Loading results…</p> : data.map((p) => (
        <Card key={p.position}>
          <CardHeader className="pb-2"><CardTitle>{p.position}</CardTitle></CardHeader>
          <CardContent>
            {p.candidates.length === 0 ? <p className="text-sm text-zinc-500">No votes yet.</p> : (
              <div className="space-y-2">
                {p.candidates.map((c: any, i: number) => {
                  const max = Math.max(...p.candidates.map((x: any) => x.votes), 1);
                  return (
                    <div key={c.candidateId} className="flex items-center gap-3 text-sm">
                      <span className="w-6 font-bold">{i + 1}.</span>
                      <span className="flex-1 min-w-0"><span className="font-medium">{c.name}</span> {c.partylist && <span className="text-zinc-500">({c.partylist})</span>}</span>
                      <span className="hidden sm:block w-40 h-2 rounded bg-zinc-200 overflow-hidden"><span className="block h-full bg-blue-600" style={{ width: `${(c.votes / max) * 100}%` }} /></span>
                      <span className="w-16 text-right font-semibold">{c.votes} vote{c.votes === 1 ? "" : "s"}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
