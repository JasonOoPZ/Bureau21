import { COURSES, STUDY_COST, MAX_COURSES_FREE } from "@/lib/courses";
import { economyErrorResponse, EconomyError, economyTx, guardedPilotUpdate } from "@/lib/economy";
import { planMotivationSpend } from "@/lib/vitals";
import { recordContractProgress } from "@/lib/daily-contracts-store";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { secureRandom } from "@/lib/secure-random";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  course: z.string(),
  amount: z.number().int().min(1).max(100).default(1),
});

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("university", auth.userId);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { course, amount } = parsed.data;
  const courseData = COURSES.find((c) => c.slug === course);
  if (!courseData) {
    return NextResponse.json({ error: "Unknown course." }, { status: 400 });
  }
  // Courses without a wired effect are "Coming soon": studying them would
  // spend motivation on nothing.
  if (!courseData.active) {
    return NextResponse.json({ error: `${courseData.name} is coming soon.` }, { status: 400 });
  }

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  // Recalculate motivation with regen
  const totalCost = STUDY_COST * amount;
  const spend = planMotivationSpend(pilot, totalCost);
  if (spend.available < totalCost) {
    return NextResponse.json(
      { error: `Not enough motivation. Need ${totalCost}, have ${spend.available}.` },
      { status: 400 }
    );
  }

  // Check course limit for non-subscribed accounts
  const existingStudies = await prisma.studyProgress.findMany({
    where: { pilotId: pilot.id },
  });

  const alreadyStudying = existingStudies.find((s) => s.course === course);
  if (!alreadyStudying) {
    const activeCount = existingStudies.filter((s) => s.points > 0).length;
    if (activeCount >= MAX_COURSES_FREE) {
      return NextResponse.json(
        { error: `You can only study ${MAX_COURSES_FREE} courses at a time.` },
        { status: 400 }
      );
    }
  }

  // Check if already at max
  const currentPoints = alreadyStudying?.points ?? 0;
  if (currentPoints >= courseData.maxPoints) {
    return NextResponse.json(
      { error: `You have already mastered ${courseData.name}.` },
      { status: 400 }
    );
  }

  // Calculate points gained (each study has a random chance of 0 or 1 point)
  let pointsGained = 0;
  for (let i = 0; i < amount; i++) {
    if (secureRandom() < 0.7) pointsGained += 1; // 70% chance per study
  }
  const newPoints = Math.min(courseData.maxPoints, currentPoints + pointsGained);

  // Charge first, as a compare-and-swap on the motivation snapshot, then
  // record the progress in the same transaction: N parallel study requests
  // from one snapshot are charged, and credited, exactly once.
  let motivationLeft: number;
  try {
    motivationLeft = await economyTx(async (tx) => {
      const charged = await guardedPilotUpdate(tx, auth.userId, spend.guard, spend.data);
      if (!charged) throw new EconomyError("Another action is still resolving. Try again.", 409);

      await tx.studyProgress.upsert({
        where: { pilotId_course: { pilotId: pilot.id, course } },
        create: { pilotId: pilot.id, course, points: newPoints },
        update: { points: newPoints },
      });
      return charged.motivation;
    });
  } catch (error) {
    return economyErrorResponse(error);
  }

  await recordContractProgress(pilot.id, "study");

  return NextResponse.json({
    message: `Studied ${courseData.name} ×${amount}. Gained ${pointsGained} point${pointsGained !== 1 ? "s" : ""}.`,
    course,
    pointsGained,
    totalPoints: newPoints,
    maxPoints: courseData.maxPoints,
    motivationLeft,
  });
}
