"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

type Status = "idle" | "loading" | "error" | "done";

/**
 * The link only lands here; confirming takes a click that POSTs the token.
 * Mail scanners pre-fetch links with GET, so a GET must never confirm.
 */
function VerifyEmailForm() {
  const token = useSearchParams().get("token") ?? "";
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function confirm() {
    setStatus("loading");
    setErrorMsg("");
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setErrorMsg(payload?.error ?? "Verification failed. The link may have expired.");
        setStatus("error");
        return;
      }
      setStatus("done");
    } catch {
      setErrorMsg("Connection error. Try again.");
      setStatus("error");
    }
  }

  if (!token) {
    return <p className="mt-6 text-sm text-red-400">This link is incomplete. Sign in and resend it from the banner.</p>;
  }

  if (status === "done") {
    return (
      <p className="mt-6 text-sm text-emerald-300">
        Email confirmed.{" "}
        <Link href="/lobby" className="underline hover:text-emerald-200">
          Return to the lobby
        </Link>
      </p>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      <p className="text-sm text-slate-300">Confirm this email address for your Bureau 21 pilot.</p>
      {errorMsg && <p className="text-sm text-red-400">{errorMsg}</p>}
      <button
        type="button"
        onClick={confirm}
        disabled={status === "loading"}
        className="w-full rounded-xl bg-cyan-400 px-4 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status === "loading" ? "Confirming..." : "Confirm Email"}
      </button>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_40%,rgba(34,211,238,0.14),transparent_50%)]" />
      <div className="w-full max-w-md rounded-3xl border border-cyan-300/25 bg-slate-950/70 p-7 shadow-[0_0_40px_rgba(8,145,178,0.18)] backdrop-blur-xl">
        <p className="text-xs uppercase tracking-[0.35em] text-cyan-300/80">Bureau 21</p>
        <h1 className="font-display mt-2 text-2xl uppercase text-slate-100">Confirm Email</h1>
        <Suspense fallback={<p className="mt-6 text-sm text-slate-400">Loading…</p>}>
          <VerifyEmailForm />
        </Suspense>
      </div>
    </main>
  );
}
