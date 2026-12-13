"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Vote } from "lucide-react";

export default function VoterLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const token = (document.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]')?.value) || undefined;
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, turnstileToken: token }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!data.success) return toast.error(data.error || "Login failed");
    if (data.role === "admin" || data.role === "superadmin") router.push("/admin/dashboard");
    else router.push("/vote");
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-blue-950 via-blue-900 to-slate-900 text-white">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center"><Vote className="w-8 h-8" /></div>
          <h1 className="text-3xl font-bold">SSC Election</h1>
          <p className="text-blue-100/80">Cast your vote for the student council elections.</p>
        </div>
        <Card className="bg-white text-zinc-900">
          <CardHeader>
            <CardTitle>Voter Login</CardTitle>
            <CardDescription>Use the account given to you by the election committee.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-sm font-medium">Username</label>
                <Input value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username" placeholder="Your username" />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Password</label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" placeholder="Your password" />
              </div>
              {siteKey ? <div className="cf-turnstile" data-sitekey={siteKey} /> : null}
              <Button type="submit" className="w-full" disabled={loading}>{loading ? "Signing in…" : "Sign in and vote"}</Button>
              <p className="text-center text-sm text-zinc-500">
                Administrator? <a className="underline font-medium" href="/admin/login">Admin login</a>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
      {siteKey ? <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer /> : null}
    </main>
  );
}
