"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, LogOut } from "lucide-react";

type Candidate = { id: number; name: string; platform?: string | null; imagePath?: string | null; partylist?: { name: string; badgeColor?: string | null; badgeTextColor?: string | null } | null };
type Position = { id: number; name: string; description?: string | null; candidates: Candidate[] };

export default function VotePage() {
  const router = useRouter();
  const [positions, setPositions] = useState<Position[]>([]);
  const [sections, setSections] = useState<{ id: number; name: string }[]>([]);
  const [selections, setSelections] = useState<Record<number, number>>({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [isTestVote, setIsTestVote] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/vote")
      .then(async (r) => {
        if (r.status === 401) return router.push("/");
        const d = await r.json();
        if (!d.success) { toast.error(d.error || "Could not load the ballot"); return; }
        setPositions(d.data); setSections(d.sections || []); setIsTestVote(!!d.isTestVote);
      })
      .catch(() => toast.error("Could not load the ballot"))
      .finally(() => setLoading(false));
  }, [router]);

  async function logout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/"); router.refresh();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (Object.keys(selections).length < positions.length)
      return toast.error("Please select a candidate for each position");
    setSubmitting(true);
    const res = await fetch("/api/vote", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ selections, name, email, sectionId: sectionId ? Number(sectionId) : undefined }),
    });
    const d = await res.json().catch(() => ({}));
    setSubmitting(false);
    if (!d.success) return toast.error(d.error || "Could not submit your vote");
    sessionStorage.setItem("ssc_voter_identifier", d.voterIdentifier || "");
    router.push("/vote/success");
  }

  if (loading) return <main className="min-h-screen flex items-center justify-center">Loading your ballot…</main>;

  return (
    <main className="min-h-screen bg-slate-100 dark:bg-zinc-950">
      <header className="sticky top-0 z-10 bg-blue-950 text-white">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="font-bold">SSC Election Ballot {isTestVote && <span className="ml-2 text-xs bg-amber-400 text-black px-2 py-0.5 rounded">TEST VOTE</span>}</h1>
          <Button variant="ghost" size="sm" onClick={logout} className="text-white hover:bg-white/10"><LogOut className="w-4 h-4 mr-1" /> Logout</Button>
        </div>
      </header>
      <form onSubmit={submit} className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <Card>
          <CardHeader><CardTitle>Your details</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1"><label className="text-sm font-medium">Full name</label><Input value={name} onChange={(e) => setName(e.target.value)} required={!isTestVote} placeholder="Juan Dela Cruz" /></div>
            <div className="space-y-1"><label className="text-sm font-medium">Section</label>
              <select value={sectionId} onChange={(e) => setSectionId(e.target.value)} required={!isTestVote} className="w-full h-9 rounded-md border bg-transparent px-2 text-sm">
                <option value="">Select section</option>
                {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="space-y-1"><label className="text-sm font-medium">Email for receipt</label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required={!isTestVote} placeholder="you@example.com" /></div>
          </CardContent>
        </Card>

        {positions.map((p) => (
          <Card key={p.id}>
            <CardHeader>
              <CardTitle>{p.name}</CardTitle>
              {p.description ? <p className="text-sm text-zinc-500">{p.description}</p> : null}
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {p.candidates.map((c) => {
                const active = selections[p.id] === c.id;
                return (
                  <button type="button" key={c.id} onClick={() => setSelections((s) => ({ ...s, [p.id]: c.id }))}
                    className={`text-left rounded-xl border-2 p-3 flex gap-3 items-center transition ${active ? "border-blue-600 bg-blue-50 dark:bg-blue-950" : "border-zinc-200 hover:border-blue-300"}`}>
                    {c.imagePath ? <img src={c.imagePath.startsWith("/") ? c.imagePath : `/candidate_images/${c.imagePath.split("/").pop()}`} alt={c.name} className="w-16 h-16 rounded-lg object-cover bg-zinc-200" /> : <div className="w-16 h-16 rounded-lg bg-zinc-200 flex items-center justify-center font-bold text-zinc-500">{c.name.slice(0, 1)}</div>}
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold flex items-center gap-2">{c.name} {active && <CheckCircle2 className="w-4 h-4 text-blue-600" />}</div>
                      {c.partylist ? <span className="inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: c.partylist.badgeColor || "#1e40af", color: c.partylist.badgeTextColor || "#fff" }}>{c.partylist.name}</span> : null}
                      {c.platform ? <p className="text-sm text-zinc-500 mt-1 line-clamp-2">{c.platform}</p> : null}
                    </div>
                  </button>
                );
              })}
              {p.candidates.length === 0 && <p className="text-sm text-zinc-500">No candidates yet for this position.</p>}
            </CardContent>
          </Card>
        ))}

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? "Submitting…" : `Submit vote (${Object.keys(selections).length}/${positions.length} selected)`}
        </Button>
        <p className="text-center text-xs text-zinc-500 pb-8">Your vote is anonymous. A receipt code is shown after submitting.</p>
      </form>
    </main>
  );
}
