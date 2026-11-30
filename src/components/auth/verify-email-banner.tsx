"use client";

import { useState } from "react";

type Status = "idle" | "sending" | "sent" | "error";

/** Thin strip under the top bar for credential sign-ups that have not confirmed their email. */
export function VerifyEmailBanner() {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  async function resend() {
    setStatus("sending");
    try {
      const response = await fetch("/api/auth/verify-email/resend", { method: "POST" });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setMessage(payload?.error ?? "Could not send the link. Try again later.");
        setStatus("error");
        return;
      }
      setStatus("sent");
    } catch {
      setMessage("Connection error. Try again.");
      setStatus("error");
    }
  }

  return (
    <div role="status" className="mx-auto mt-2 flex w-full max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-200">
      <span>Verify your email to send credits to or attack other pilots.</span>
      {status === "sent" ? (
        <span className="text-emerald-300">Link sent. Check your inbox.</span>
      ) : (
        <button
          type="button"
          onClick={resend}
          disabled={status === "sending"}
          className="font-semibold uppercase tracking-[0.08em] text-amber-300 underline-offset-2 hover:text-amber-100 hover:underline focus-visible:underline disabled:opacity-60"
        >
          {status === "sending" ? "Sending..." : "Resend link"}
        </button>
      )}
      {status === "error" && <span className="text-red-300">{message}</span>}
    </div>
  );
}
