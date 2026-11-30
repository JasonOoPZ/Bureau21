import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { TopBar } from "@/components/layout/top-bar";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function TrainingGroundsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <Breadcrumb items={[{ label: "Primaris", href: "/primaris" }, { label: "Training Grounds" }]} />
          <PixelBanner scene="training-grounds" title="Training Grounds" subtitle="Controlled sparring environment. Test your build against training dummies." />

          <div className="ui-panel p-4">
            <p className="text-[12px] text-ink-muted">
              The Training Grounds offer a controlled sparring environment. Test your build against
              training dummies, review combat mechanics, or warm up before entering the real arena.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/gym"
              className="ui-panel p-4 transition hover:border-accent/40"
            >
              <p className="text-[12px] font-bold text-accent">Galaxy Gym</p>
              <p className="mt-1 text-[10px] text-ink-faint">Train your core combat stats: strength, speed, endurance, and confidence.</p>
            </Link>
            <Link
              href="/battle"
              className="ui-panel p-4 transition hover:border-danger/40"
            >
              <p className="text-[12px] font-bold text-danger">Battle Arena</p>
              <p className="mt-1 text-[10px] text-ink-faint">Enter PvP combat. Real stakes, real rewards.</p>
            </Link>
            <Link
              href="/primaris/fight-pit"
              className="ui-panel p-4 transition hover:border-danger/40"
            >
              <p className="text-[12px] font-bold text-danger">Fight Pit</p>
              <p className="mt-1 text-[10px] text-ink-faint">Underground PvE brawls against station lowlifes.</p>
            </Link>
            <Link
              href="/station/academy"
              className="ui-panel p-4 transition hover:border-accent/40"
            >
              <p className="text-[12px] font-bold text-accent">The Academy</p>
              <p className="mt-1 text-[10px] text-ink-faint">Advanced combat training modules and ATK/DEF tuning.</p>
            </Link>
          </div>

          <div className="ui-panel p-4">
            <p className="text-[11px] font-bold text-ink-muted">Combat Tips</p>
            <ul className="mt-2 space-y-1 text-[11px] text-ink-faint">
              <li>• Your ATK/DEF split determines how your strength is distributed in battle.</li>
              <li>• Speed affects hit order and dodge chance.</li>
              <li>• Endurance reduces damage taken per blow.</li>
              <li>• Higher confidence increases critical hit chance.</li>
              <li>• Equipment bonuses from the Armory can significantly boost your combat power.</li>
              <li>• The Fight Pit offers PvE combat — real damage, but rewards scale with opponent level.</li>
            </ul>
          </div>
        </div>
      </main>
    </>
  );
}
