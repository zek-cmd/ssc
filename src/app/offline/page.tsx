/* Ported from the original index.php: when the site switch is DOWN, every
   public page answers 503 with this page instead of loading. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function OfflinePage() {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 px-4">
      <div className="text-center max-w-md">
        <h1 className="text-7xl font-black text-red-700">503</h1>
        <p className="mt-2 mb-8 text-zinc-500 dark:text-zinc-400 font-medium">
          Service Unavailable
        </p>
        <a
          href="/admin/maintenance"
          className="inline-block px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-semibold text-sm transition-colors"
        >
          Logout
        </a>
      </div>
    </div>
  );
}
