"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Pencil, Trash2 } from "lucide-react";

async function api(entity: string, body?: any) {
  const res = await fetch(`/api/admin/${entity}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  return res.json();
}

export function useEntity(entity: string) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    const d = await api(entity);
    setRows(d.data || []);
    setLoading(false);
  }, [entity]);
  useEffect(() => { reload(); }, [reload]);
  return { rows, setRows, reload, loading };
}

export async function saveRow(entity: string, data: any) {
  const d = await api(entity, data);
  if (!d.success) throw new Error(d.error || "Save failed");
  toast.success("Saved");
  return d.data;
}

export async function deleteRow(entity: string, id: number) {
  if (!confirm("Delete this record? This cannot be undone.")) return false;
  const d = await api(entity, { action: "delete", id });
  if (!d.success) { toast.error(d.error || "Delete failed"); return false; }
  toast.success("Deleted");
  return true;
}

export function RowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex gap-1 justify-end">
      <Button type="button" variant="ghost" size="sm" onClick={onEdit}><Pencil className="w-4 h-4" /></Button>
      <Button type="button" variant="ghost" size="sm" onClick={onDelete} className="text-red-600"><Trash2 className="w-4 h-4" /></Button>
    </div>
  );
}

export function EntityCard({ title, children }: { title: string; children: React.ReactNode }) {
  return <Card><CardHeader className="pb-3"><CardTitle>{title}</CardTitle></CardHeader><CardContent>{children}</CardContent></Card>;
}

export { Button, Input, Plus };
