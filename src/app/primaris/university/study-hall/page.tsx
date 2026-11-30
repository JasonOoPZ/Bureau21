import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { TopBar } from "@/components/layout/top-bar";
import { StudyHallClient } from "@/components/game/study-hall-client";
import { getOrCreatePilotState } from "@/lib/game-state";
import { COURSES, STUDY_COST } from "@/lib/courses";
import { GAME_CONSTANTS } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function StudyHallPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  const now = new Date();
  const minutesElapsed = Math.floor(
    (now.getTime() - pilot.lastMotivationAt.getTime()) / (1000 * 60)
  );
  const regenAmount = Math.floor(minutesElapsed / GAME_CONSTANTS.MOTIVATION_REGEN_MINUTES);
  const currentMotivation = Math.min(
    pilot.motivation + regenAmount,
    GAME_CONSTANTS.MOTIVATION_CAP_FREE
  );

  const studies = await prisma.studyProgress.findMany({
    where: { pilotId: pilot.id },
  });

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-3">
          <Breadcrumb items={[{ label: "Lobby", href: "/lobby" }, { label: "Primaris", href: "/primaris" }, { label: "University", href: "/primaris/university" }, { label: "Study Hall" }]} />

          <div className="rounded-control border border-accent/40 bg-surface p-4">
            <h1 className="text-xl font-bold uppercase tracking-widest text-accent">Study Hall</h1>
          </div>

          <StudyHallClient
            courses={COURSES}
            progress={studies.map((s) => ({ course: s.course, points: s.points }))}
            motivation={currentMotivation}
            studyCost={STUDY_COST}
          />
        </div>
      </main>
    </>
  );
}
