"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

async function api(entity: string, body?: unknown) {
  const res = await fetch(
    `/api/admin/${entity}`,
    body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : undefined,
  );
  return res.json();
}

export type Row = { id: number } & Record<string, unknown>;

export function useEntity(entity: string) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    const d = await api(entity);
    setRows(d.data || []);
    setLoading(false);
  }, [entity]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { rows, setRows, reload, loading };
}

export async function saveRow(entity: string, data: Record<string, unknown>) {
  const d = await api(entity, data);
  if (!d.success) throw new Error(d.error || "Save failed");
  toast.success("Saved");
  return d.data;
}

export async function deleteRow(entity: string, id: number) {
  if (!confirm("Delete this record? This cannot be undone.")) return false;
  const d = await api(entity, { action: "delete", id });
  if (!d.success) {
    toast.error(d.error || "Delete failed");
    return false;
  }
  toast.success("Deleted");
  return true;
}

export function RowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex gap-1 justify-end">
      <button
        type="button"
        onClick={onEdit}
        className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-all duration-300"
        aria-label="Edit"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="p-1.5 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/30 text-red-500 transition-all duration-300"
        aria-label="Delete"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    </div>
  );
}

export function PageHeading({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-white">{title}</h1>
        {subtitle ? <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium mt-0.5">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EntityCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card mb-6">
      <h2 className="text-lg font-bold text-zinc-900 dark:text-white mb-4">{title}</h2>
      {children}
    </div>
  );
}
