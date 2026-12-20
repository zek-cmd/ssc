import type { AdminPermissions } from "./auth";

/* Who may open the Accounts screen, and how much of it they may use.

   Mirrors the old AccountController: the role decides the ceiling and the two
   flags decide what is left on the screen once that ceiling is reached.

     full     - superadmin: sees every account, adds, edits and deletes,
                except its own account (which can never be deleted).
     manage   - admin trusted with account management: edits accounts, but
                superadmin accounts are invisible and adding / deleting is off.
     password - admin allowed only a password change: sees voter accounts and
                nothing else on the form (no role, no permissions, no delete).
     none     - no access at all: the menu entry is hidden and the page refuses. */
export type AccountAccess = "full" | "manage" | "password" | "none";

export type AccountPerms = AdminPermissions & { canModifyOwnPasswordOnly: boolean };

export function accountAccess(role: string, perms: AccountPerms): AccountAccess {
  if (role === "superadmin") return "full";
  if (role !== "admin") return "none";
  if (perms.canManageAccounts) return "manage";
  if (perms.canModifyOwnPasswordOnly) return "password";
  return "none";
}

/** The Accounts menu entry is shown for both full and password-only access. */
export function canSeeAccounts(role: string, perms: AccountPerms) {
  return accountAccess(role, perms) !== "none";
}
