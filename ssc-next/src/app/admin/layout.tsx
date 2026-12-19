import { redirect } from "next/navigation";
import { getSessionUser, adminPermissions } from "@/lib/auth";
import { AdminShell } from "@/components/admin-shell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user || !["admin", "superadmin"].includes(user.role)) redirect("/admin-login");

  // Permission flags are read from the users table, the way the old system
  // did, so the sidebar shows only what this account may open.
  const permissions = await adminPermissions(user.userId);

  return (
    <AdminShell
      name={user.name || user.username}
      role={user.role}
      isSuperAdmin={user.role === "superadmin"}
      permissions={permissions}
    >
      {children}
    </AdminShell>
  );
}
