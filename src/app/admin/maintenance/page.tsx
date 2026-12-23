"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/* Ported from the original maintenance view: same split logo + glass card,
   same single switch button, same three second reload after toggling. */
export default function MaintenancePage() {
  const router = useRouter();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => setEnabled(!!d?.data?.enable_site))
      .catch(() => setEnabled(true));
  }, []);

  async function toggle() {
    if (busy || enabled === null) return;
    setBusy(true);
    setMsg("Toggling...");
    const next = !enabled;
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enable_site: next }),
    });
    const d = await res.json().catch(() => ({}));
    if (d.success) {
      setEnabled(next);
      setMsg(next ? "Site is now UP" : "Site is now DOWN");
      setTimeout(() => window.location.reload(), 3000);
    } else {
      setBusy(false);
      setMsg(d.error || "Failed to toggle");
    }
  }

  async function logout() {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    router.push("/admin-login");
  }

  return (
    <div className="min-h-[calc(100dvh-8rem)] flex items-center justify-center px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-5xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center justify-items-center">
          <div className="text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo/softnet.png" alt="SOFTNET Logo" className="w-24 h-24 mx-auto mb-4" />
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-[-0.04em] text-zinc-900 dark:text-white">
              Maintenance Mode
            </h1>
            <p className="mt-3 text-sm lg:text-base text-zinc-500 dark:text-zinc-400 font-medium">
              Site status:{" "}
              {enabled === null ? (
                <span className="badge-gray">...</span>
              ) : enabled ? (
                <span className="badge-green">UP</span>
              ) : (
                <span className="badge-red">DOWN</span>
              )}
            </p>
          </div>

          <div className="w-full max-w-sm">
            <div className="card-glass p-8 space-y-6 text-center">
              <button
                type="button"
                id="toggleSiteBtn"
                onClick={toggle}
                disabled={busy || enabled === null}
                className="btn-primary w-full disabled:opacity-50"
              >
                {msg ||
                  (enabled === null
                    ? "Checking status..."
                    : enabled
                      ? "Take Site DOWN"
                      : "Bring Site UP")}
              </button>

              {enabled ? (
                <Link href="/admin/dashboard" className="btn-secondary w-full inline-flex">
                  Dashboard
                </Link>
              ) : null}

              <button type="button" onClick={logout} className="btn-secondary w-full">
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
