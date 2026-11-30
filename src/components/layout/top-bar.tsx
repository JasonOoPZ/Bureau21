import { TopBarFrame } from "@/components/layout/top-bar-frame";
import type { BureauNavLink } from "@/lib/navigation";
import { prisma } from "@/lib/prisma";
import type { Session } from "next-auth";
import Link from "next/link";

interface TopBarProps {
  session: Session;
}

export async function TopBar({ session }: TopBarProps) {
  const isAdmin = session.user.role === "admin";

  const pilot = await prisma.pilotState.findUnique({
    where: { userId: session.user.id },
  });

  let customQuicklinks: BureauNavLink[] = [];
  try {
    const raw = (pilot as Record<string, unknown> | null)?.customQuicklinks;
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
    />
  );
}
