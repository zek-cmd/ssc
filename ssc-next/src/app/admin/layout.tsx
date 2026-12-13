import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, Users, BarChart3, ScrollText, MonitorCog, Settings2, LogOut } from "lucide-react";

const LINKS = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/election", label: "Election Setup", icon: Settings2 },
  { href: "/admin/results", label: "Results", icon: BarChart3 },
  { href: "/admin/accounts", label: "Accounts", icon: Users },
  { href: "/admin/logs", label: "Audit & Security", icon: ScrollText },
  { href: "/admin/sessions", label: "Sessions & Settings", icon: MonitorCog },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user || !["admin", "superadmin"].includes(user.role)) redirect("/admin/login");
  return (
    <div className="min-h-screen flex bg-slate-100 dark:bg-zinc-950">
      <aside className="hidden md:flex w-60 shrink-0 flex-col bg-blue-950 text-white p-4 gap-1 sticky top-0 h-screen">
        <div className="px-2 py-3">
          <div className="font-bold text-lg">SSC Election</div>
          <div className="text-xs text-blue-200/70">{user.name} · {user.role}</div>
        </div>
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/10">
            <Icon className="w-4 h-4" /> {label}
          </Link>
        ))}
        <form action="/api/auth" method="post" className="mt-auto" />
        <form
          action={async () => {
            "use server";
            const { clearSessionCookie } = await import("@/lib/auth");
            await clearSessionCookie();
            redirect("/admin/login");
          }}
        >
          <Button variant="ghost" className="w-full justify-start text-white hover:bg-white/10"><LogOut className="w-4 h-4 mr-2" /> Logout</Button>
        </form>
      </aside>
      <div className="flex-1 min-w-0">
        <nav className="md:hidden flex gap-2 overflow-x-auto bg-blue-950 text-white p-3 text-sm sticky top-0 z-10">
          {LINKS.map(({ href, label }) => <Link key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-1.5 hover:bg-white/10">{label}</Link>)}
        </nav>
        <main className="p-4 sm:p-6 max-w-6xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
