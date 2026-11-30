import { VerifyEmailBanner } from "@/components/auth/verify-email-banner";
import { TopBarFrame } from "@/components/layout/top-bar-frame";
import type { BureauNavLink } from "@/lib/navigation";
import { prisma } from "@/lib/prisma";
import type { Session } from "next-auth";
import Link from "next/link";

/** The only pilot fields the bar renders. */
export interface TopBarPilot {
  callsign: string;
  level: number;
  customQuicklinks: string;
}

interface TopBarProps {
  session: Session;
  /**
   * Pass the pilot when the page already loaded it (any PilotState row fits)
   * to skip the bar's own query.
   */
  pilot?: TopBarPilot | null;
}

export async function TopBar({ session, pilot: pilotProp }: TopBarProps) {
  const isAdmin = session.user.role === "admin";

  const pilot =
    pilotProp ??
    (await prisma.pilotState.findUnique({
      where: { userId: session.user.id },
      select: { callsign: true, level: true, customQuicklinks: true },
    }));

  let customQuicklinks: BureauNavLink[] = [];
  try {
    const raw = pilot?.customQuicklinks;
    if (typeof raw === "string" && raw !== "[]") {
      customQuicklinks = JSON.parse(raw);
    }
  } catch {
    /* ignore */
  }

  return (
    <TopBarFrame
      isAdmin={isAdmin}
      quicklinks={customQuicklinks}
      pilotSlot={
        <Link href="/house" className="hidden shrink-0 text-right sm:block">
          <p className="truncate text-[11px] text-ink-muted">{pilot?.callsign ?? session.user.name ?? session.user.email}</p>
          <p className={`text-[11px] uppercase tracking-wider ${isAdmin ? "text-warning" : "text-accent"}`}>
            Lv.{pilot?.level ?? 1} · {session.user.role}
          </p>
        </Link>
      }
      banner={session.user.emailVerified === false ? <VerifyEmailBanner /> : null}
    />
  );
}
