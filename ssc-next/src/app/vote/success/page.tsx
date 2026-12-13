"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2 } from "lucide-react";

export default function VoteSuccessPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  useEffect(() => setCode(sessionStorage.getItem("ssc_voter_identifier") || ""), []);

  async function logout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/"); router.refresh();
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-slate-100 dark:bg-zinc-950">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CheckCircle2 className="w-14 h-14 mx-auto text-green-600" />
          <CardTitle className="text-2xl">Vote submitted</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-zinc-500">Thank you for voting. A receipt has been queued to your email address if you provided one.</p>
          {code && <div className="rounded-lg bg-zinc-100 dark:bg-zinc-800 p-3"><div className="text-xs uppercase tracking-wide text-zinc-500">Your receipt code</div><div className="font-mono font-bold text-lg break-all">{code}</div></div>}
          <Button className="w-full" onClick={logout}>Done — log out</Button>
        </CardContent>
      </Card>
    </main>
  );
}
