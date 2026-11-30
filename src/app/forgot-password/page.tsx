"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus("loading");

    await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    // Always show success to prevent email enumeration
    setStatus("done");
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_40%,rgba(34,211,238,0.15),transparent_50%)]" />
      <div className="w-full max-w-md rounded-3xl border border-accent/25 bg-surface-sunken/70 p-7 shadow-[0_0_40px_rgba(8,145,178,0.18)] backdrop-blur-xl">
        <p className="text-xs uppercase tracking-[0.35em] text-accent/80">Bureau 21</p>
        <h1 className="font-display mt-2 text-2xl uppercase text-ink">Reset Access Credentials</h1>

        {status === "done" ? (
          <div className="mt-6 space-y-4">
            <p className="text-sm text-ink-muted leading-relaxed">
              If an account exists for <span className="text-accent">{email}</span>, a reset link has been dispatched. Check your inbox — and your spam folder.
            </p>
            <p className="text-xs text-ink-faint">
              In development, the reset link is printed to the server console.
            </p>
            <Link
              href="/"
              className="mt-4 block text-center text-xs uppercase tracking-[0.2em] text-accent hover:text-accent transition"
            >
              ← Return to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label htmlFor="forgot-email" className="block text-sm text-ink-muted">
              Pilot Email
              <input id="forgot-email" name="email" autoComplete="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="captain@private-mail.com"
                className="mt-1 w-full rounded-panel border border-edge-strong bg-surface-sunken px-4 py-3 text-base sm:text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/70 transition placeholder:text-ink-faint focus:border-accent"
                required
              />
            </label>
            <button
              type="submit"
              disabled={status === "loading"}
              className="w-full rounded-panel bg-cyan-400 px-4 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {status === "loading" ? "Dispatching..." : "Send Reset Link"}
            </button>
            <Link
              href="/"
              className="block text-center text-xs uppercase tracking-[0.2em] text-ink-faint hover:text-ink-muted transition"
            >
              ← Back to sign in
            </Link>
          </form>
        )}
      </div>
    </main>
  );
}
