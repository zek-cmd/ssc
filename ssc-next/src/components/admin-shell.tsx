"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEscape } from "@/lib/use-escape";

/* The svg icons are the same paths the original system used, so the sidebar
   looks and reads exactly as it did before the migration. */
const ICONS: Record<string, React.ReactElement> = {
  dashboard: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  ),
  results: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  ),
  accounts: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  ),
  audit: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  controls: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  ),
  events: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c5.591 3.824 10.29 9 11.622 5.176 5.344-1.029 9.582-4.73 9.942-8.19A12.02 12.02 0 0021.618-1.04z" />
    </svg>
  ),
  power: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.636 5.636a9 9 0 1012.728 0M12 3v9" />
    </svg>
  ),
  trash: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  ),
  export: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  refresh: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  ),
  lookup: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
    </svg>
  ),
  logout: (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
  ),
};

/* Exactly the links each old view declared for itself before rendering the
   shared sidebar. The old system never showed a full menu on every page: the
   dashboard listed the other screens, and each screen offered only its own
   actions plus the way back. Keeping that here is what makes the menu match. */
const NAV_BY_PAGE: Record<string, string[]> = {
  "/admin/dashboard": [
    "/admin/results",
    "/admin/accounts",
    "/admin/logs",
    "/admin/events",
    "/admin/sessions",
  ],
  "/admin/results": ["/admin/dashboard"],
  "/admin/accounts": ["/admin/dashboard"],
  "/admin/logs": ["/admin/dashboard"],
  "/admin/events": ["/admin/dashboard"],
  "/admin/sessions": ["/admin/dashboard"],
  // The maintenance screen rendered without the shared sidebar at all.
  "/admin/maintenance": [],
};

const NAV = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "dashboard", perm: null },
  { href: "/admin/results", label: "Results", icon: "results", perm: null },
  { href: "/admin/accounts", label: "Accounts", icon: "accounts", perm: "canManageAccounts" },
  { href: "/admin/logs", label: "Audit Logs", icon: "audit", perm: "canManageAuditLogs" },
  { href: "/admin/sessions", label: "Sessions", icon: "controls", perm: "canManageSessions" },
  { href: "/admin/events", label: "Security Events", icon: "events", perm: "canManageAuditLogs" },
] as const;

const COLLAPSE_KEY = "ssc_sidebar_collapsed";

const PAGE_TITLES: Record<string, string> = {
  "/admin/dashboard": "Dashboard",
  "/admin/results": "Results",
  "/admin/accounts": "Accounts",
  "/admin/logs": "Audit Logs",
  "/admin/sessions": "Sessions",
  "/admin/events": "Security Events",
  "/admin/maintenance": "Maintenance",
};

export type ShellPermissions = {
  canManageAuditLogs: boolean;
  canManageAccounts: boolean;
  canDeleteElection: boolean;
  canExportCsv: boolean;
  canEditInfo: boolean;
  canManageVote: boolean;
  canManageSessions: boolean;
  canModifyOwnPasswordOnly: boolean;
};

export function AdminShell({
  children,
  name,
  role,
  isSuperAdmin,
  permissions,
}: {
  children: React.ReactNode;
  name: string;
  role: string;
  isSuperAdmin: boolean;
  permissions: ShellPermissions;
}) {
  const pathname = usePathname();
  const pageTitle = PAGE_TITLES[pathname] ?? "Dashboard";
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileHeaderRef = useRef<HTMLElement | null>(null);
  const [resultsHidden, setResultsHidden] = useState(true);
  const [refreshOn, setRefreshOn] = useState(true);
  useEscape(mobileOpen, () => setMobileOpen(false));
  /* Tapping or clicking anywhere outside the hamburger header closes the
     phone menu. pointerdown covers both finger and mouse in one listener. */
  useEffect(() => {
    if (!mobileOpen) return;
    const onDown = (e: PointerEvent) => {
      const header = mobileHeaderRef.current;
      if (header && e.target instanceof Node && !header.contains(e.target)) {
        setMobileOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [mobileOpen]);
  const onResults = pathname === "/admin/results";
  const onDashboard = pathname === "/admin/dashboard";
  const onLogs = pathname === "/admin/logs";
  const onMaintenance = pathname === "/admin/maintenance";

  /* Results buttons on the page talk to the sidebar ones through window
     events, which is how a shared shell stays one-way down the tree. */
  function dispatch(event: string) {
    window.dispatchEvent(new Event(event));
  }

  /* The results page reports its hidden/shown state so the sidebar button can
     read Hide / Show exactly like the old syncPrivacyToggleText(). */
  useEffect(() => {
    const onState = (e: Event) => setResultsHidden(!!(e as CustomEvent).detail);
    window.addEventListener("ssc:results-hidden-state", onState);
    return () => window.removeEventListener("ssc:results-hidden-state", onState);
  }, []);
  const privacyLabel = resultsHidden ? "Show Results" : "Hide Results";
  /* Auto-refresh is reported by the results page; the button turns green while
     it is running, and stays the default colour when it is off. */
  useEffect(() => {
    const onRefresh = (e: Event) => setRefreshOn(!!(e as CustomEvent).detail);
    window.addEventListener("ssc:results-refresh-state", onRefresh);
    return () => window.removeEventListener("ssc:results-refresh-state", onRefresh);
  }, []);
  const refreshClass = refreshOn
    ? "text-green-600 dark:text-green-400"
    : "text-zinc-700 dark:text-zinc-300";
  const refreshTitle = refreshOn ? "Auto-refresh: ON" : "Auto-refresh: OFF";

  /* Two filters, like the old system: the page decides which links exist, and
     the account's permissions decide which of those it may open. */
  const allowedHrefs = NAV_BY_PAGE[pathname] ?? ["/admin/dashboard"];
  const navItems = NAV.filter(
    (item) =>
      allowedHrefs.includes(item.href) &&
      (item.href === "/admin/accounts"
        ? isSuperAdmin || permissions.canManageAccounts || permissions.canModifyOwnPasswordOnly
        : !item.perm || isSuperAdmin || permissions[item.perm as keyof ShellPermissions]),
  );
  const canVotingControls = onDashboard && (isSuperAdmin || permissions.canManageVote);
  const canExportCsv = isSuperAdmin || permissions.canExportCsv;
  const canClearLogs = isSuperAdmin || permissions.canManageAuditLogs;
  const canDeleteElection = isSuperAdmin || permissions.canDeleteElection;

  // Restore the collapsed state before anything else, the way the old inline
  // script did, so the sidebar does not flash wide on first paint.
  useEffect(() => {
    const stored = sessionStorage.getItem(COLLAPSE_KEY) === "1";
    setCollapsed(stored && role !== "admin");
    document.documentElement.classList.toggle("sidebar-is-collapsed", stored && role !== "admin");
  }, [role]);

  function toggleCollapse() {
    const next = !collapsed;
    setCollapsed(next);
    sessionStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
    document.documentElement.classList.toggle("sidebar-is-collapsed", next);
  }

  async function logout() {
    await fetch("/api/auth", { method: "DELETE" });
    window.location.href = "/admin-login";
  }

  /* maintenance.php rendered its own full screen without the shared sidebar,
     so the maintenance page must not be wrapped in the admin shell. */
  if (onMaintenance) {
    return <>{children}</>;
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-zinc-50 dark:bg-zinc-950">
      <aside
        id="adminSidebar"
        className="hidden lg:flex lg:flex-col w-72 bg-white dark:bg-zinc-900 border-r border-zinc-200/60 dark:border-zinc-800/60 transition-all duration-300 ease-out"
      >
        <div className="p-5 border-b border-zinc-200/60 dark:border-zinc-800/60 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3 min-w-0 sidebar-logo">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center overflow-hidden shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo/softnet.png" alt="Logo" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-white truncate">
                  Election Management
                </h1>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">{pageTitle}</p>
              </div>
            </div>
            {!collapsed ? (
              <button
                id="sidebarCollapseBtn"
                onClick={toggleCollapse}
                className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 shrink-0 ml-2"
                aria-label="Collapse sidebar"
              >
                <svg className="w-4 h-4 text-zinc-500 dark:text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            ) : null}
          </div>
          {collapsed ? (
            <button
              onClick={toggleCollapse}
              className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 mx-auto block"
              aria-label="Expand sidebar"
            >
              <svg className="w-4 h-4 text-zinc-500 dark:text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          ) : null}
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                className={`sidebar-link flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium transition-all duration-300 sidebar-expanded-item ${
                  active
                    ? "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-r-2 border-blue-600"
                    : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                {ICONS[item.icon]}
                <span className="sidebar-label truncate">{item.label}</span>
              </Link>
            );
          })}
          {navItems.map((item) => (
            <Link
              key={`${item.href}-collapsed`}
              href={item.href}
              title={item.label}
              className="sidebar-link sidebar-collapsed-item hidden items-center justify-center px-3 py-2.5 rounded-2xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300"
            >
              {ICONS[item.icon]}
            </Link>
          ))}
          {/* Results page offered only its own actions plus the link back to the
              dashboard, exactly as results.php declared for itself. */}
          {onResults ? (
            <>
              <button
                type="button"
                id="toggleResultsPrivacy"
                onClick={() => dispatch("ssc:results-toggle-hidden")}
                className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 text-left sidebar-expanded-item"
              >
                {ICONS.events}
                <span className="sidebar-label truncate">{privacyLabel}</span>
              </button>
              <button
                type="button"
                title={privacyLabel}
                onClick={() => dispatch("ssc:results-toggle-hidden")}
                className="w-full hidden items-center justify-center px-3 py-2.5 rounded-2xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 sidebar-collapsed-item"
              >
                {ICONS.events}
              </button>
              <button
                type="button"
                id="toggleRefresh"
                title={refreshTitle}
                onClick={() => dispatch("ssc:results-toggle-refresh")}
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 sidebar-expanded-item ${refreshClass}`}
              >
                {ICONS.refresh}
                <span className="sidebar-label truncate">Auto-refresh</span>
              </button>
              <button
                type="button"
                title={refreshTitle}
                onClick={() => dispatch("ssc:results-toggle-refresh")}
                className={`w-full hidden items-center justify-center px-3 py-2.5 rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 sidebar-collapsed-item ${refreshClass}`}
              >
                {ICONS.refresh}
              </button>
              <button
                type="button"
                id="openVoteLookup"
                onClick={() => dispatch("ssc:results-lookup")}
                className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 text-left sidebar-expanded-item"
              >
                {ICONS.lookup}
                <span className="sidebar-label truncate">Vote Lookup</span>
              </button>
              <button
                type="button"
                title="Vote Lookup"
                onClick={() => dispatch("ssc:results-lookup")}
                className="w-full hidden items-center justify-center px-3 py-2.5 rounded-2xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 sidebar-collapsed-item"
              >
                {ICONS.lookup}
              </button>
              {canExportCsv ? (
                <>
                  <button
                    type="button"
                    id="exportCSVBtn"
                    onClick={() => dispatch("ssc:results-export")}
                    className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 text-left sidebar-expanded-item"
                  >
                    {ICONS.export}
                    <span className="sidebar-label truncate">Export CSV</span>
                  </button>
                  <button
                    type="button"
                    title="Export CSV"
                    onClick={() => dispatch("ssc:results-export")}
                    className="w-full hidden items-center justify-center px-3 py-2.5 rounded-2xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 sidebar-collapsed-item"
                  >
                    {ICONS.export}
                  </button>
                </>
              ) : null}
              {canDeleteElection ? (
                <>
                  <button
                    type="button"
                    id="deleteElectionData"
                    onClick={() => dispatch("ssc:results-delete")}
                    className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all duration-300 text-left sidebar-expanded-item"
                  >
                    {ICONS.trash}
                    <span className="sidebar-label truncate">Delete Data</span>
                  </button>
                  <button
                    type="button"
                    title="Delete Data"
                    onClick={() => dispatch("ssc:results-delete")}
                    className="w-full hidden items-center justify-center px-3 py-2.5 rounded-2xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all duration-300 sidebar-collapsed-item"
                  >
                    {ICONS.trash}
                  </button>
                </>
              ) : null}
            </>
          ) : null}
          {/* Audit Logs had Export CSV and Clear All Logs in its sidebar. */}
          {onLogs && canClearLogs ? (
            <>
              <button
                type="button"
                id="exportCSVBtn"
                onClick={() => dispatch("ssc:logs-export")}
                className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 sidebar-expanded-item"
              >
                {ICONS.export}
                <span className="sidebar-label truncate">Export CSV</span>
              </button>
              <button
                type="button"
                title="Export CSV"
                onClick={() => dispatch("ssc:logs-export")}
                className="w-full hidden items-center justify-center px-3 py-2.5 rounded-2xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 sidebar-collapsed-item"
              >
                {ICONS.export}
              </button>
              <button
                type="button"
                id="clearLogsBtn"
                onClick={() => dispatch("ssc:logs-clear")}
                className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-red-500 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all duration-300 sidebar-expanded-item"
              >
                {ICONS.trash}
                <span className="sidebar-label truncate">Clear All Logs</span>
              </button>
              <button
                type="button"
                title="Clear All Logs"
                onClick={() => dispatch("ssc:logs-clear")}
                className="w-full hidden items-center justify-center px-3 py-2.5 rounded-2xl text-red-500 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all duration-300 sidebar-collapsed-item"
              >
                {ICONS.trash}
              </button>
            </>
          ) : null}
          {/* Voting Controls lived only on the dashboard and only for accounts
              allowed to manage voting. */}
          {canVotingControls ? (
            <>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("ssc:voting-controls"))}
                className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 sidebar-expanded-item"
              >
                {ICONS.controls}
                <span className="sidebar-label truncate">Voting Controls</span>
              </button>
              <button
                type="button"
                title="Voting Controls"
                onClick={() => window.dispatchEvent(new Event("ssc:voting-controls"))}
                className="w-full hidden items-center justify-center px-3 py-2.5 rounded-2xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300 sidebar-collapsed-item"
              >
                {ICONS.controls}
              </button>
            </>
          ) : null}
        </nav>

        <div className="p-4 border-t border-zinc-200/60 dark:border-zinc-800/60 shrink-0">
          <div className="flex items-center space-x-3 sidebar-user-info mb-3">
            <div className="w-9 h-9 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center text-white text-sm font-bold shrink-0">
              {name.slice(0, 1).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">{name}</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                {isSuperAdmin ? "Super Admin" : "Admin"}
              </p>
            </div>
          </div>
          <button
            id="sidebarLogoutButton"
            onClick={logout}
            className="flex items-center justify-center w-full px-3 py-2.5 text-sm font-semibold text-red-500 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-2xl transition-all duration-300"
          >
            {ICONS.logout}
            <span className="sidebar-label ml-2">Logout</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header ref={mobileHeaderRef} className="lg:hidden glass-strong border-b border-zinc-200/60 dark:border-zinc-800/60 px-4 py-3 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 flex items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo/softnet.png" alt="Logo" className="w-full h-full object-contain" />
              </div>
              <div>
                <h1 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-white">Election Management</h1>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">{pageTitle}</p>
              </div>
            </div>
            <button
              id="mobileMenuBtn"
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-300"
              aria-label="Toggle menu"
            >
              <svg className="w-5 h-5 text-zinc-600 dark:text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {mobileOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
          <div
            className={`grid transition-all duration-300 ease-out ${mobileOpen ? "grid-rows-[1fr] opacity-100 mt-3 pt-3 border-t border-zinc-200/60 dark:border-zinc-800/60" : "grid-rows-[0fr] opacity-0"} overflow-hidden`}
          >
            <div className={`space-y-0.5 ${mobileOpen ? "overflow-y-auto max-h-[calc(100dvh-8rem)]" : "overflow-hidden"}`}>
              {navItems.map((item) => (
                <Link
                  key={`m-${item.href}`}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {ICONS[item.icon]}
                  <span>{item.label}</span>
                </Link>
              ))}
              {/* The old header partial carried the page's sidebar actions into
                  the phone menu, tagged -Mobile, so pages render there too.
                  On Results the bottom bar already holds those actions, so the
                  menu stays down to Dashboard and Logout. */}
              <div id="mobileNavExtra" className="space-y-0.5">
                {onLogs && canClearLogs ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        dispatch("ssc:logs-export");
                        setMobileOpen(false);
                      }}
                      className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      {ICONS.export}
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dispatch("ssc:logs-clear");
                        setMobileOpen(false);
                      }}
                      className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-red-500 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      {ICONS.trash}
                      <span>Clear All Logs</span>
                    </button>
                  </>
                ) : null}
                {canVotingControls ? (
                  <button
                    type="button"
                    onClick={() => {
                      window.dispatchEvent(new Event("ssc:voting-controls"));
                      setMobileOpen(false);
                    }}
                    className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    {ICONS.controls}
                    <span>Voting Controls</span>
                  </button>
                ) : null}
              </div>
              <button
                onClick={logout}
                className="flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-sm font-semibold text-red-500 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 w-full"
              >
                {ICONS.logout}
                <span>Logout</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6 lg:px-8 lg:py-8 pb-20 lg:pb-8">
          <div className="max-w-full mx-auto">{children}</div>
        </main>

        {/* The old results page carried its own bottom bar on phones. */}
        {onResults ? (
          <nav className="lg:hidden fixed bottom-0 left-0 right-0 glass-strong border-t border-zinc-200/60 dark:border-zinc-800/60 z-30">
            <div className="flex justify-around py-1.5">
              <button
                type="button"
                onClick={() => dispatch("ssc:results-toggle-hidden")}
                className="flex flex-col items-center px-1.5 py-0.5 text-[10px] text-zinc-500 dark:text-zinc-400 font-medium"
              >
                {resultsHidden ? ICONS.events : ICONS.results}
                <span>{resultsHidden ? "Show" : "Hide"}</span>
              </button>
              <button
                type="button"
                onClick={() => dispatch("ssc:results-toggle-refresh")}
                className={`flex flex-col items-center px-1.5 py-0.5 text-[10px] font-medium ${refreshClass}`}
              >
                {ICONS.refresh}
                <span>Auto</span>
              </button>
              <button
                type="button"
                onClick={() => dispatch("ssc:results-lookup")}
                className="flex flex-col items-center px-1.5 py-0.5 text-[10px] text-zinc-500 dark:text-zinc-400 font-medium"
              >
                {ICONS.lookup}
                <span>Lookup</span>
              </button>
              {isSuperAdmin || permissions.canExportCsv ? (
                <button
                  type="button"
                  onClick={() => dispatch("ssc:results-export")}
                  className="flex flex-col items-center px-1.5 py-0.5 text-[10px] text-zinc-500 dark:text-zinc-400 font-medium"
                >
                  {ICONS.export}
                  <span>Export CSV</span>
                </button>
              ) : null}
              {isSuperAdmin || permissions.canDeleteElection ? (
                <button
                  type="button"
                  onClick={() => dispatch("ssc:results-delete")}
                  className="flex flex-col items-center px-1.5 py-0.5 text-[10px] text-red-500 font-medium"
                >
                  {ICONS.export}
                  <span>Delete</span>
                </button>
              ) : null}
            </div>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
