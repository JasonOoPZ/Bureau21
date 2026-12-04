"use client";

import { useEffect } from "react";

/**
 * Last-resort boundary for errors in the root layout itself (error.tsx cannot
 * catch those). It replaces the whole document, so globals.css and the theme
 * are not loaded: styles are inline on purpose. The server side of the same
 * error is logged by onRequestError in src/instrumentation.ts; the digest
 * shown here matches that log line.
 */

interface GlobalErrorProps {
  error: unknown;
  /** Re-fetches and re-renders (Next.js 16.3+). */
  retry?: () => void;
  /** Older recovery prop, used as a fallback. */
  reset?: () => void;
}

const page: React.CSSProperties = {
  margin: 0,
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "16px",
  background: "#05070d",
  color: "#e2e8f0",
  fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
};

const panel: React.CSSProperties = {
  maxWidth: 440,
  width: "100%",
  border: "1px solid rgba(248, 113, 113, 0.4)",
  borderRadius: 12,
  padding: "28px 24px",
  background: "rgba(15, 23, 42, 0.85)",
  boxShadow: "0 0 40px rgba(248, 113, 113, 0.12)",
};

const button: React.CSSProperties = {
  marginTop: 20,
  padding: "10px 18px",
  borderRadius: 8,
  border: "1px solid rgba(248, 113, 113, 0.6)",
  background: "rgba(248, 113, 113, 0.15)",
  color: "#fecaca",
  font: "inherit",
  cursor: "pointer",
};

function digestOf(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "digest" in error) {
    return String((error as { digest: unknown }).digest);
  }
  return null;
}

export default function GlobalError({ error, retry, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const recover = retry ?? reset;
  const digest = digestOf(error);

  return (
    <html lang="en">
      <body style={page}>
        <title>Bureau 21 · System fault</title>
        <main style={panel}>
          <p style={{ margin: 0, fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase", color: "#f87171" }}>
            Critical system fault
          </p>
          <h1 style={{ margin: "10px 0 12px", fontSize: 22 }}>The station lost power</h1>
          <p style={{ margin: 0, lineHeight: 1.5, color: "#94a3b8" }}>
            Something failed before the station could load. Your pilot and credits are safe.
          </p>
          {recover ? (
            <button type="button" style={button} onClick={() => recover()}>
              Try again
            </button>
          ) : (
            <a href="/lobby" style={{ ...button, display: "inline-block", textDecoration: "none" }}>
              Back to lobby
            </a>
          )}
          {digest ? (
            <p style={{ margin: "20px 0 0", fontFamily: "ui-monospace, monospace", fontSize: 11, color: "#475569" }}>
              Fault reference: {digest}
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
