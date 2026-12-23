"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Turnstile } from "@/components/turnstile";

/* The old public/login.php form. Guest Mode is handled by the page that
   renders this component, so the form is never flashed to a guest visitor. */
export function VoterLoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, turnstileToken: token }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!data.success) {
      setError(data.error || "Login failed");
      return toast.error(data.error || "Login failed");
    }
    if (data.role === "admin" || data.role === "superadmin") router.push("/admin/dashboard");
    else router.push("/home");
  }

  return (
    <div className="min-h-dvh bg-zinc-50 dark:bg-zinc-950">
      <div className="min-h-dvh flex items-center justify-center px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-5xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center justify-items-center">
            <div className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo/softnet.png" alt="SOFTNET Logo" className="w-24 h-24 mx-auto mb-4" />
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-[-0.04em] text-zinc-900 dark:text-white">
                SITCI Election Management
              </h2>
              <p className="mt-3 text-sm lg:text-base text-zinc-500 dark:text-zinc-400 font-medium">
                SOFTNET Information Technology Center, Inc.
              </p>
            </div>

            <div className="w-full max-w-sm">
              {error ? <div className="alert-error mb-6" role="alert">{error}</div> : null}

              <form id="loginForm" className="card-glass p-8 space-y-5" onSubmit={submit}>
                <div>
                  <label htmlFor="username" className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                    Username
                  </label>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    required
                    autoComplete="off"
                    className="input-field"
                    placeholder="Enter your username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                    Password
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    className="input-field"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <Turnstile onToken={setToken} />

                <button type="submit" id="loginButton" className="btn-primary w-full" disabled={loading}>
                  {loading ? "Signing in…" : "Sign in"}
                </button>

                <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">
                  Administrator?{" "}
                  <a className="underline font-semibold" href="/admin-login">Admin login</a>
                </p>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
