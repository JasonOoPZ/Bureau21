"use client";

import { FormEvent, Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";

function ResetPasswordForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const email = params.get("email") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "done">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMsg("");

    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirm) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setStatus("loading");

    const response = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, token, password }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      setErrorMsg(payload?.error ?? "Reset failed. The link may have expired.");
      setStatus("error");
      return;
    }

    setStatus("done");
    setTimeout(() => router.push("/"), 2500);
  }

  if (!token || !email) {
    return (
      <p className="mt-6 text-sm text-danger">
        Invalid reset link. Please request a new one from the{" "}
        <Link href="/forgot-password" className="underline hover:text-danger">
          forgot password
        </Link>{" "}
        page.
      </p>
    );
  }

  return (
    <>
      {status === "done" ? (
        <div className="mt-6 space-y-3">
          <p className="text-sm text-success">
            Password updated. Redirecting to sign in…
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label htmlFor="reset-password" className="block text-sm text-ink-muted">
            New Password
            <input id="reset-password" name="password" autoComplete="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="mt-1 w-full rounded-panel border border-edge-strong bg-surface-sunken px-4 py-3 text-base sm:text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/70 transition placeholder:text-ink-faint focus:border-accent"
              required
            />
          </label>
          <label htmlFor="reset-password-confirm" className="block text-sm text-ink-muted">
            Confirm Password
            <input id="reset-password-confirm" name="confirm" autoComplete="new-password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat new password"
              className="mt-1 w-full rounded-panel border border-edge-strong bg-surface-sunken px-4 py-3 text-base sm:text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/70 transition placeholder:text-ink-faint focus:border-accent"
              required
            />
          </label>
          {errorMsg && <p role="alert" className="text-sm text-danger">{errorMsg}</p>}
          <button
            type="submit"
            disabled={status === "loading"}
            className="w-full rounded-panel bg-cyan-400 px-4 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {status === "loading" ? "Updating..." : "Set New Password"}
          </button>
        </form>
      )}
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_40%,rgba(34,211,238,0.14),transparent_50%)]" />
      <div className="w-full max-w-md rounded-3xl border border-accent/25 bg-surface-sunken/70 p-7 shadow-[0_0_40px_rgba(8,145,178,0.18)] backdrop-blur-xl">
        <p className="text-xs uppercase tracking-[0.35em] text-accent/80">Bureau 21</p>
        <h1 className="font-display mt-2 text-2xl uppercase text-ink">Set New Password</h1>
        <Suspense fallback={<p className="mt-6 text-sm text-ink-muted">Loading…</p>}>
          <ResetPasswordForm />
        </Suspense>
        <Link
          href="/"
          className="mt-5 block text-center text-xs uppercase tracking-[0.2em] text-ink-faint hover:text-ink-muted transition"
        >
          ← Back to sign in
        </Link>
      </div>
    </main>
  );
}
