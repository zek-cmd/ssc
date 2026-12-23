"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageLoader } from "@/components/page-loader";

/* Guest Mode is on but this visitor has no session yet. A page render cannot
   write the cookie, so the guest session is asked for over the network and the
   page is then reloaded. */
export function GuestEntry() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/guest", { method: "POST" })
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        if (d?.success) router.refresh();
        else setFailed(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [router]);

  if (failed)
    return (
      <div className="min-h-dvh flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 px-4">
        <div className="text-center max-w-sm">
          <h2 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-white mb-3">
            Could not start a session
          </h2>
          <p className="text-zinc-500 dark:text-zinc-400 text-sm font-medium mb-6">
            Please reload the page, or sign in instead.
          </p>
          <a href="/" className="btn-primary inline-flex">
            Back to login
          </a>
        </div>
      </div>
    );

  return (
    <div className="min-h-dvh bg-zinc-50 dark:bg-zinc-950">
      <PageLoader />
    </div>
  );
}
