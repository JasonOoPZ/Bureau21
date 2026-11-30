import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { Toaster } from "@/components/ui/toaster";
import { lobbyLink, topNavLinks, type BureauNavLink } from "@/lib/navigation";
import Link from "next/link";
import type { ReactNode } from "react";

interface TopBarFrameProps {
  isAdmin: boolean;
  quicklinks: BureauNavLink[];
  /** Right-hand pilot summary; loading skeletons pass a placeholder. */
  pilotSlot: ReactNode;
  /** Optional strip under the header row (e.g. the email-verification banner from #19). */
  banner?: ReactNode;
}

/**
 * The in-game header and mobile tab bar without any data fetching, so route
 * loading skeletons can render the same chrome the page will.
 */
export function TopBarFrame({ isAdmin, quicklinks, pilotSlot, banner = null }: TopBarFrameProps) {
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-edge bg-backdrop/85 px-4 py-2 backdrop-blur sm:px-6">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-4">
            <Link
              href={lobbyLink.href}
              aria-label={`Bureau 21 ${lobbyLink.label}`}
              className="font-display shrink-0 text-sm uppercase tracking-[0.22em] text-accent"
            >
              Bureau 21
            </Link>
            <nav className="hidden items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted lg:flex">
              {topNavLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className={`rounded-chip px-2 py-1 transition-colors duration-150 hover:bg-accent/10 hover:text-accent ${
                    link.label === "Primaris" ? "font-black text-accent" : ""
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              {quicklinks.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-ink-faint">|</span>
                  {quicklinks.map((link, i) => (
                    <Link
                      key={`ql-${i}`}
                      href={link.href}
                      className="rounded-chip px-1 text-warning transition-colors hover:text-ink"
                    >
                      {link.label}
                    </Link>
                  ))}
                </>
              )}
              {isAdmin ? (
                <Link href="/admin" className="rounded-chip px-1 text-warning transition-colors hover:text-ink">
                  Admin
                </Link>
              ) : null}
            </nav>
          </div>
          {pilotSlot}
        </div>
        {banner}
      </header>
      <MobileTabBar isAdmin={isAdmin} quicklinks={quicklinks} />
      <Toaster />
    </>
  );
}
