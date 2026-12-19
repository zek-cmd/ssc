export function SiteHeader({ pageTitle, backHref }: { pageTitle?: string; backHref?: string }) {
  return (
    <header className="glass-strong sticky top-0 z-30 border-b border-zinc-200/60 dark:border-zinc-800/60">
      <div className="mx-auto max-w-full px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between py-3 sm:py-4">
          <div className="flex items-center space-x-3 sm:space-x-4">
            <div className="w-8 h-8 flex items-center justify-center overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo/softnet.png" alt="Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-zinc-900 dark:text-white">
                SITCI Election Management
              </h1>
              <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                {pageTitle ?? "SOFTNET Information Technology Center, Inc."}
              </p>
            </div>
          </div>
          {backHref ? (
            <a
              href={backHref}
              className="inline-flex items-center gap-2 px-3 py-2 sm:px-4 rounded-2xl text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 bg-white/70 dark:bg-zinc-800/70 ring-1 ring-zinc-200 dark:ring-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-all duration-300 shrink-0"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span>Home</span>
            </a>
          ) : null}
        </div>
      </div>
    </header>
  );
}
