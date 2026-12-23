import { redirect } from "next/navigation";
import { getSwitch } from "@/lib/settings";
import { getSessionUser } from "@/lib/auth";
import { GuestEntry } from "@/components/guest-entry";
import { VoterLoginForm } from "@/components/voter-login-form";

export const dynamic = "force-dynamic";

/* The public entry point. Rendered on the server so Guest Mode never flashes
   the login form: a visitor with no session either gets the guest loader (which
   starts the session and reloads) or the login form, decided before any HTML
   is sent. */
export default async function VoterLoginPage() {
  const sw = await getSwitch();
  const user = await getSessionUser();

  if (sw.enable_guest) {
    if (user) redirect("/home");
    return <GuestEntry />;
  }

  /* Already signed in as a voter: no reason to show the form again. Admins are
     left on the form so they can reach the admin login link. */
  if (user && user.role === "voter") redirect("/home");

  return <VoterLoginForm />;
}
