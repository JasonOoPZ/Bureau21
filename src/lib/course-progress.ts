import type { ActiveCourseSlug } from "@/lib/course-effects";
import { prisma } from "@/lib/prisma";

/** The pilot's study points in one course (0 if never studied). */
export async function getCoursePoints(pilotId: string, course: ActiveCourseSlug): Promise<number> {
  const progress = await prisma.studyProgress.findUnique({
    where: { pilotId_course: { pilotId, course } },
    select: { points: true },
  });
  return progress?.points ?? 0;
}
