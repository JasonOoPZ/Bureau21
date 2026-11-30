import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";
import { claimOnce, releaseClaim, tooManyRequests } from "@/lib/rate-limit";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";

const CHAT_HISTORY_SIZE = 60;
const CHAT_COOLDOWN_MS = 3_000;

const messageSchema = z.object({
  body: z.string().min(1).max(500),
});

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Message too short or too long." }, { status: 400 });
  }

  // One message per 3 seconds. claimOnce is an atomic insert on a unique
  // token, so parallel requests cannot all pass a read-then-write check.
  if (!(await claimOnce(`chat:${session.user.id}`, CHAT_COOLDOWN_MS))) {
    return tooManyRequests("Slow down — 3s cooldown.", CHAT_COOLDOWN_MS);
  }

  let message;
  try {
    message = await prisma.chatMessage.create({
      data: {
        authorId: session.user.id,
        body: parsed.data.body.trim(),
      },
      include: { author: { select: { id: true, name: true } } },
    });
  } catch (error) {
    // The message never posted, so don't charge the cooldown for it.
    await releaseClaim(`chat:${session.user.id}`).catch(() => undefined);
    console.error("[chat] message insert failed", { userId: session.user.id, error });
    return NextResponse.json({ error: "Message failed to send. Try again." }, { status: 500 });
  }

  return NextResponse.json({ message });
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  // Newest 60, returned oldest-first for display.
  const newest = await prisma.chatMessage.findMany({
    orderBy: { createdAt: "desc" },
    take: CHAT_HISTORY_SIZE,
    include: { author: { select: { id: true, name: true } } },
  });
  const messages = newest.reverse();

  // Count pilots active in the last 5 minutes
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
  const onlineCount = await prisma.pilotState.count({
    where: { lastActionAt: { gte: fiveMinAgo } },
  });

  return NextResponse.json({ messages, onlineCount });
}
