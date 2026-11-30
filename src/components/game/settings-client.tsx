"use client";

import { sideRailLinks } from "@/lib/navigation";
import { themes, type ThemeId } from "@/lib/themes";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface QuickLink {
  href: string;
  label: string;
}

interface SettingsClientProps {
  currentTheme: string;
  currentQuicklinks: QuickLink[];
  currentCallsign: string;
  walletAddress: string | null;
}

const THEME_COOKIE = "bureau21-theme";
const THEME_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

// Read by the root layout on the next request so the theme survives reloads.
function persistThemeCookie(themeId: ThemeId) {
  document.cookie = `${THEME_COOKIE}=${themeId};path=/;max-age=${THEME_COOKIE_MAX_AGE_SECONDS};samesite=lax`;
}

export function SettingsClient({ currentTheme, currentQuicklinks, currentCallsign, walletAddress }: SettingsClientProps) {
  const router = useRouter();
  const [activeTheme, setActiveTheme] = useState<string>(currentTheme);
  const [callsign, setCallsign] = useState(currentCallsign);
  const [callsignSaving, setCallsignSaving] = useState(false);
  const [callsignMessage, setCallsignMessage] = useState("");
  const [quicklinks, setQuicklinks] = useState<(QuickLink | null)[]>(() => {
    const slots: (QuickLink | null)[] = [...currentQuicklinks];
    while (slots.length < 5) slots.push(null);
    return slots;
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function handleThemeChange(themeId: ThemeId) {
    setActiveTheme(themeId);
    setMessage("");

    // Apply immediately — optimistic update
    if (themeId === "original") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", themeId);
    }
    persistThemeCookie(themeId);

    // Persist to DB in background
    setSaving(true);
    try {
      await fetch("/api/game/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: themeId }),
      });
    } catch {
      /* cookie ensures theme persists even if DB save fails */
    }
    setSaving(false);
    setMessage("Theme applied!");
  }

  function handleQuicklinkChange(index: number, href: string) {
    const newLinks = [...quicklinks];
    if (!href) {
      newLinks[index] = null;
    } else {
      const found = sideRailLinks.find((l) => l.href === href);
      if (found) {
        newLinks[index] = { href: found.href, label: found.label };
      }
    }
    setQuicklinks(newLinks);
  }

  async function saveQuicklinks() {
    setSaving(true);
    setMessage("");
    const cleaned = quicklinks.filter((l): l is QuickLink => l !== null);
    try {
      const res = await fetch("/api/game/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customQuicklinks: cleaned }),
      });
      if (res.ok) {
        setMessage("Quicklinks saved!");
        router.refresh();
      }
    } catch {
      setMessage("Failed to save quicklinks.");
    }
    setSaving(false);
  }

  return (
    <div className="space-y-4">
      {/* Callsign / Username */}
      <div className="ui-panel p-4">
        <p className="mb-1 text-[10px] uppercase tracking-[0.15em] text-ink-faint">Pilot Callsign</p>
        <p className="mb-3 text-[10px] text-ink-faint">
          Your display name across Bureau 21. 2–24 characters. Letters, numbers, spaces, hyphens, and underscores only.
        </p>
        <div className="flex items-end gap-3">
          <label htmlFor="settings-callsign" className="flex-1">
            <span className="sr-only">New callsign</span>
            <input id="settings-callsign" name="callsign" autoComplete="off"
              type="text"
              value={callsign}
              onChange={(e) => { setCallsign(e.target.value); setCallsignMessage(""); }}
              maxLength={24}
              placeholder="Enter new callsign"
              className="w-full rounded-control border border-edge-strong/80 bg-surface-sunken/60 px-4 py-3 text-base sm:text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/70 transition placeholder:text-ink-faint focus:border-accent/60 focus:shadow-[0_0_12px_rgba(34,211,238,0.1)]"
            />
            <p className="mt-1 text-[10px] text-ink-muted">{callsign.length}/24 characters</p>
          </label>
          <button
            onClick={async () => {
              const trimmed = callsign.trim();
              if (trimmed.length < 2) { setCallsignMessage("Callsign must be at least 2 characters."); return; }
              if (trimmed === currentCallsign) { setCallsignMessage("That's already your callsign."); return; }
              setCallsignSaving(true);
              setCallsignMessage("");
              try {
                const res = await fetch("/api/game/settings", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ callsign: trimmed }),
                });
                const data = await res.json().catch(() => null);
                if (res.ok) {
                  setCallsignMessage("Callsign updated!");
                  router.refresh();
                } else {
                  setCallsignMessage(data?.error ?? "Failed to update callsign.");
                }
              } catch {
                setCallsignMessage("Network error.");
              }
              setCallsignSaving(false);
            }}
            disabled={callsignSaving || callsign.trim().length < 2}
            className="shrink-0 rounded-chip border border-accent/40 bg-accent/15 px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.12em] text-accent transition hover:bg-accent/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {callsignSaving ? "Saving..." : "Save"}
          </button>
        </div>
        {callsignMessage && (
          <p className={`mt-2 text-[11px] font-semibold ${
            callsignMessage.includes("updated") ? "text-success" : "text-danger"
          }`} role="status">{callsignMessage}</p>
        )}
      </div>

      {/* Theme Picker */}
      <div className="ui-panel p-4">
        <p className="mb-3 text-[10px] uppercase tracking-[0.15em] text-ink-faint">Interface Theme</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {themes.map((theme) => (
            <button
              key={theme.id}
              onClick={() => handleThemeChange(theme.id)}
              disabled={saving}
              className={`group relative min-h-[44px] rounded-control border p-3 text-left transition
                ${activeTheme === theme.id
                  ? "border-accent bg-accent/10 ring-1 ring-accent/30"
                  : "border-edge-strong bg-surface-sunken/30 hover:border-accent/60"
                }`}
            >
              {/* Color preview bar */}
              <div className="mb-2 flex gap-1">
                <div
                  className="h-6 w-6 rounded-full border border-white/10"
                  style={{ backgroundColor: theme.preview.bg }}
                  title="Background"
                />
                <div
                  className="h-6 w-6 rounded-full border border-white/10"
                  style={{ backgroundColor: theme.preview.accent }}
                  title="Accent"
                />
                <div
                  className="h-6 w-6 rounded-full border border-white/10"
                  style={{ backgroundColor: theme.preview.panel }}
                  title="Panel"
                />
              </div>
              <p className="text-[12px] font-bold text-ink">{theme.name}</p>
              <p className="mt-0.5 text-[10px] text-ink-muted">{theme.description}</p>
              {activeTheme === theme.id && (
                <span className="absolute right-2 top-2 text-[10px] font-bold uppercase tracking-wider text-accent">
                  Active
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Quicklinks */}
      <div className="ui-panel p-4">
        <p className="mb-1 text-[10px] uppercase tracking-[0.15em] text-ink-faint">Custom Quicklinks</p>
        <p className="mb-3 text-[10px] text-ink-faint">
          Pick up to 5 shortcuts that appear in your top navigation bar in gold.
        </p>
        <div className="space-y-2">
          {quicklinks.map((link, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="w-6 shrink-0 text-center text-[11px] font-bold text-warning">{i + 1}</span>
              <select
                aria-label={`Quicklink slot ${i + 1}`}
                value={link?.href ?? ""}
                onChange={(e) => handleQuicklinkChange(i, e.target.value)}
                className="w-full rounded-chip border border-edge-strong bg-surface-sunken/50 px-3 py-2 text-base sm:text-[12px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-warning/70 focus:border-warning/60"
              >
                <option value="">— Empty Slot —</option>
                {sideRailLinks.map((navLink) => (
                  <option key={navLink.href} value={navLink.href}>
                    {navLink.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <button
          onClick={saveQuicklinks}
          disabled={saving}
          className="mt-3 rounded-chip border border-warning/50 bg-warning/10 px-4 py-2 text-[12px] font-semibold text-warning transition hover:bg-warning/20 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Quicklinks"}
        </button>
      </div>

      {message && (
        <p className="text-center text-[11px] font-semibold text-success">{message}</p>
      )}

      {/* Wallet Info */}
      <div className="ui-panel p-4">
        <p className="mb-3 text-[10px] uppercase tracking-[0.15em] text-ink-faint">Thirdweb Wallet</p>
        {walletAddress ? (
          <div className="flex items-center gap-3">
            <code className="flex-1 rounded-chip border border-edge-strong bg-surface-sunken/50 px-3 py-2 text-[12px] text-accent select-all">
              {walletAddress}
            </code>
            <button
              onClick={() => {
                navigator.clipboard.writeText(walletAddress);
                setMessage("Wallet address copied!");
              }}
              className="shrink-0 rounded-chip border border-edge-strong bg-surface-sunken/50 px-3 py-2 text-[11px] text-ink-muted transition hover:border-accent/60 hover:text-accent"
            >
              Copy
            </button>
          </div>
        ) : (
          <p className="text-[11px] text-ink-faint">No wallet assigned yet.</p>
        )}
      </div>

      {/* Sign Out */}
      <div className="rounded-control border border-danger/40 bg-surface p-4">
        <p className="mb-1 text-[10px] uppercase tracking-[0.15em] text-ink-faint">Session</p>
        <p className="mb-3 text-[10px] text-ink-faint">
          Sign out of your Bureau 21 account on this device.
        </p>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/" })}
          className="rounded-chip border border-danger/40 bg-danger/10 px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.15em] text-danger transition hover:border-danger hover:bg-danger/20 hover:text-danger"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
