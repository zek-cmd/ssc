"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/auth", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, admin: true }),
    });
    const d = await res.json().catch(() => ({}));
    setLoading(false);
    if (!d.success) return toast.error(d.error || "Login failed");
    router.push("/admin/dashboard"); router.refresh();
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-blue-950 via-blue-900 to-slate-900 text-white">
      <Card className="w-full max-w-md bg-white text-zinc-900">
        <CardHeader>
          <Shield className="w-8 h-8 text-blue-700" />
          <CardTitle>Administrator Login</CardTitle>
          <CardDescription>For election committee admins and superadmins only.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1"><label className="text-sm font-medium">Username</label><Input value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username" /></div>
            <div className="space-y-1"><label className="text-sm font-medium">Password</label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></div>
            <Button type="submit" className="w-full" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</Button>
            <p className="text-center text-sm text-zinc-500"><a className="underline" href="/">Back to voter login</a></p>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
