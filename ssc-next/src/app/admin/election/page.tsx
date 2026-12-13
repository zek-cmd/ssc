"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEntity, saveRow, deleteRow, RowActions, EntityCard } from "@/components/entity";
import { Plus } from "lucide-react";

const blank = { id: 0, name: "", description: "", sortOrder: 0, badgeColor: "#1e40af", badgeTextColor: "#ffffff" };

export default function ElectionSetupPage() {
  const positions = useEntity("positions");
  const partylists = useEntity("partylists");
  const candidates = useEntity("candidates");
  const sections = useEntity("sections");

  const [posForm, setPosForm] = useState({ ...blank });
  const [plForm, setPlForm] = useState({ ...blank });
  const [secForm, setSecForm] = useState({ ...blank });
  const [candForm, setCandForm] = useState<any>({ id: 0, name: "", platform: "", positionId: "", partylistId: "", imagePath: "" });

  const submit = (entity: string, form: any, setForm: any, reload: () => void) => async (e: React.FormEvent) => {
    e.preventDefault();
    try { await saveRow(entity, { ...form, id: form.id || undefined, sortOrder: Number(form.sortOrder || 0) }); setForm({ ...blank }); reload(); }
    catch (err: any) { alert(err.message); }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Election Setup</h1>
      <p className="text-sm text-zinc-500 -mt-4">Positions, candidates, partylists and sections voters choose from.</p>

      <EntityCard title="Positions">
        <form onSubmit={submit("positions", posForm, setPosForm, positions.reload)} className="flex flex-wrap gap-2 mb-4">
          <Input className="max-w-xs" placeholder="Position name" value={posForm.name} onChange={(e) => setPosForm({ ...posForm, name: e.target.value })} required />
          <Input className="max-w-[10rem]" type="number" placeholder="Sort order" value={posForm.sortOrder} onChange={(e) => setPosForm({ ...posForm, sortOrder: Number(e.target.value) })} />
          <Input className="flex-1 min-w-40" placeholder="Description (optional)" value={posForm.description} onChange={(e) => setPosForm({ ...posForm, description: e.target.value })} />
          <Button type="submit"><Plus className="w-4 h-4 mr-1" />{posForm.id ? "Update" : "Add"}</Button>
        </form>
        <Table rows={positions.rows} cols={["Name", "Description", "Sort"]} render={(r: any) => [r.name, r.description || "—", r.sortOrder]} onEdit={(r: any) => setPosForm({ ...blank, ...r })} onDelete={async (r: any) => { if (await deleteRow("positions", r.id)) positions.reload(); }} />
      </EntityCard>

      <EntityCard title="Partylists">
        <form onSubmit={submit("partylists", plForm, setPlForm, partylists.reload)} className="flex flex-wrap gap-2 mb-4">
          <Input className="max-w-xs" placeholder="Partylist name" value={plForm.name} onChange={(e) => setPlForm({ ...plForm, name: e.target.value })} required />
          <label className="text-sm flex items-center gap-1">Badge <input type="color" value={plForm.badgeColor} onChange={(e) => setPlForm({ ...plForm, badgeColor: e.target.value })} /></label>
          <label className="text-sm flex items-center gap-1">Text <input type="color" value={plForm.badgeTextColor} onChange={(e) => setPlForm({ ...plForm, badgeTextColor: e.target.value })} /></label>
          <Input className="max-w-[10rem]" type="number" placeholder="Sort order" value={plForm.sortOrder} onChange={(e) => setPlForm({ ...plForm, sortOrder: Number(e.target.value) })} />
          <Button type="submit"><Plus className="w-4 h-4 mr-1" />{plForm.id ? "Update" : "Add"}</Button>
        </form>
        <Table rows={partylists.rows} cols={["Name", "Badge", "Sort"]} render={(r: any) => [r.name, <span key="b" className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ background: r.badgeColor, color: r.badgeTextColor }}>{r.name}</span>, r.sortOrder]} onEdit={(r: any) => setPlForm({ ...blank, ...r })} onDelete={async (r: any) => { if (await deleteRow("partylists", r.id)) partylists.reload(); }} />
      </EntityCard>

      <EntityCard title="Candidates">
        <form onSubmit={submit("candidates", candForm, setCandForm, candidates.reload)} className="flex flex-wrap gap-2 mb-4">
          <Input className="max-w-xs" placeholder="Candidate name" value={candForm.name} onChange={(e) => setCandForm({ ...candForm, name: e.target.value })} required />
          <select className="h-9 rounded-md border bg-transparent px-2 text-sm" value={candForm.positionId} onChange={(e) => setCandForm({ ...candForm, positionId: e.target.value })} required>
            <option value="">Select position</option>
            {positions.rows.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className="h-9 rounded-md border bg-transparent px-2 text-sm" value={candForm.partylistId} onChange={(e) => setCandForm({ ...candForm, partylistId: e.target.value })}>
            <option value="">No partylist</option>
            {partylists.rows.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <Input className="max-w-xs" placeholder="Image path (optional, e.g. candidate_123.jpg)" value={candForm.imagePath} onChange={(e) => setCandForm({ ...candForm, imagePath: e.target.value })} />
          <Input className="flex-1 min-w-48" placeholder="Platform / bio (optional)" value={candForm.platform} onChange={(e) => setCandForm({ ...candForm, platform: e.target.value })} />
          <Button type="submit"><Plus className="w-4 h-4 mr-1" />{candForm.id ? "Update" : "Add"}</Button>
        </form>
        <Table rows={candidates.rows} cols={["Candidate", "Position", "Partylist"]} render={(r: any) => [r.name, r.position?.name || r.positionId, r.partylist?.name || "—"]} onEdit={(r: any) => setCandForm({ id: r.id, name: r.name, platform: r.platform || "", positionId: r.positionId, partylistId: r.partylistId || "", imagePath: r.imagePath || "" })} onDelete={async (r: any) => { if (await deleteRow("candidates", r.id)) candidates.reload(); }} />
      </EntityCard>

      <EntityCard title="Sections">
        <form onSubmit={submit("sections", secForm, setSecForm, sections.reload)} className="flex flex-wrap gap-2 mb-4">
          <Input className="max-w-xs" placeholder="Section name (e.g. IT 101)" value={secForm.name} onChange={(e) => setSecForm({ ...secForm, name: e.target.value })} required />
          <Input className="max-w-[10rem]" type="number" placeholder="Sort order" value={secForm.sortOrder} onChange={(e) => setSecForm({ ...secForm, sortOrder: Number(e.target.value) })} />
          <Button type="submit"><Plus className="w-4 h-4 mr-1" />{secForm.id ? "Update" : "Add"}</Button>
        </form>
        <Table rows={sections.rows} cols={["Section", "Sort"]} render={(r: any) => [r.name, r.sortOrder]} onEdit={(r: any) => setSecForm({ ...blank, ...r })} onDelete={async (r: any) => { if (await deleteRow("sections", r.id)) sections.reload(); }} />
      </EntityCard>
    </div>
  );
}

function Table({ rows, cols, render, onEdit, onDelete }: any) {
  if (!rows.length) return <p className="text-sm text-zinc-500">No records yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-left border-b">{cols.map((c: string) => <th key={c} className="py-2 pr-3">{c}</th>)}<th className="py-2" /></tr></thead>
        <tbody>{rows.map((r: any) => <tr key={r.id} className="border-b last:border-0">{render(r).map((v: any, i: number) => <td key={i} className="py-2 pr-3 align-top">{v}</td>)}<td className="py-2"><RowActions onEdit={() => onEdit(r)} onDelete={() => onDelete(r)} /></td></tr>)}</tbody>
      </table>
    </div>
  );
}
