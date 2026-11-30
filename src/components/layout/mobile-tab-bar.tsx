"use client";

import {
  isActivePath,
  mobileMoreLinks,
  mobileTabLinks,
  type BureauNavLink,
  type MobileTabIcon,
} from "@/lib/navigation";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

interface MobileTabBarProps {
  isAdmin: boolean;
  quicklinks: BureauNavLink[];
}

const ICON_PATHS: Record<MobileTabIcon | "more", string> = {
  lobby: "M3 11.5 12 4l9 7.5M5.5 10v9.5h5v-5h3v5h5V10",
  gym: "M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10",
  battle: "M14.5 4.5 19.5 4.5 19.5 9.5 9 20 4 15ZM5 19l3-3M13 6l5 5",
  station: "M12 3v4M12 17v4M3 12h4M17 12h4M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z",
  more: "M5 7h14M5 12h14M5 17h14",
};

function TabIcon({ name }: { name: MobileTabIcon | "more" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

const TAB_CLASS =
  "flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-control px-1 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70";

/**
 * Bottom tab bar for in-game pages below the lg breakpoint, where the top nav
 * is hidden. "More" opens a modal sheet (native <dialog>, so focus is trapped
 * and Escape closes it) listing every other destination.
 */
export function MobileTabBar({ isAdmin, quicklinks }: MobileTabBarProps) {
  const pathname = usePathname();
  const sheetRef = useRef<HTMLDialogElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Close the sheet once navigation lands on a new page.
  useEffect(() => {
    sheetRef.current?.close();
  }, [pathname]);

  // The tab bar disappears at lg; don't leave an open modal behind if the
  // viewport grows past it (rotation, resize).
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) sheetRef.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const moreLinks = isAdmin ? [...mobileMoreLinks, { href: "/admin", label: "Admin" }] : mobileMoreLinks;
  const moreActive = moreLinks.some((link) => isActivePath(pathname, link.href)) &&
    !mobileTabLinks.some((tab) => isActivePath(pathname, tab.href));

  function openSheet() {
    sheetRef.current?.showModal();
    setSheetOpen(true);
  }

  function closeSheet() {
    sheetRef.current?.close();
  }

  return (
    <>
      <nav
        aria-label="Primary"
        data-mobile-tab-bar
        className="fixed inset-x-0 bottom-0 z-40 border-t border-edge bg-backdrop/95 px-2 pt-1 backdrop-blur lg:hidden"
        style={{ paddingBottom: "max(0.25rem, env(safe-area-inset-bottom))" }}
      >
        <ul className="mx-auto flex max-w-lg items-stretch gap-1">
          {mobileTabLinks.map((tab) => {
            const active = isActivePath(pathname, tab.href);
            return (
              <li key={tab.href} className="flex flex-1">
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`${TAB_CLASS} ${active ? "text-accent" : "text-ink-muted hover:text-ink"}`}
                >
                  <TabIcon name={tab.icon} />
                  <span>{tab.label}</span>
                </Link>
              </li>
            );
          })}
          <li className="flex flex-1">
            <button
              type="button"
              onClick={openSheet}
              aria-haspopup="dialog"
              aria-expanded={sheetOpen}
              aria-controls="mobile-more-sheet"
              className={`${TAB_CLASS} ${moreActive ? "text-accent" : "text-ink-muted hover:text-ink"}`}
            >
              <TabIcon name="more" />
              <span>More</span>
            </button>
          </li>
        </ul>
      </nav>

      <dialog
        id="mobile-more-sheet"
        ref={sheetRef}
        aria-labelledby="mobile-more-title"
        onClose={() => setSheetOpen(false)}
        onClick={(event) => {
          // A click on the backdrop lands on the <dialog> element itself.
          if (event.target === event.currentTarget) closeSheet();
        }}
        className="m-0 mt-auto max-h-[80dvh] overscroll-contain w-full max-w-none overflow-y-auto rounded-t-panel border border-b-0 border-edge-strong bg-surface-raised p-0 text-ink backdrop:bg-surface-sunken/70"
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-edge bg-surface-raised px-4 py-2">
          <h2 id="mobile-more-title" className="font-display text-sm uppercase tracking-[0.2em] text-accent">
            All destinations
          </h2>
          <button
            type="button"
            onClick={closeSheet}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
          >
            <span aria-hidden="true">✕</span>
            <span className="sr-only">Close menu</span>
          </button>
        </div>
        <ul
          className="grid grid-cols-2 gap-1 px-3 pt-2"
          style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          {[...moreLinks, ...quicklinks].map((link, index) => {
            const active = isActivePath(pathname, link.href);
            return (
              <li key={`${link.href}-${index}`}>
                <Link
                  href={link.href}
                  onClick={closeSheet}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[44px] items-center rounded-control border px-3 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 ${
                    active
                      ? "border-accent/50 bg-accent/10 text-accent"
                      : "border-edge bg-surface-sunken/60 text-ink-muted hover:border-edge-strong hover:text-ink"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </dialog>
    </>
  );
}
