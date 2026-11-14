import crypto from "node:crypto";
import { prisma } from "@/lib/db/prisma";

function generateBlindCode(): string {
  return `C-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

/**
 * Assigns up to `count` completed, not-yet-assigned-to-this-teacher
 * conversations for blind review. Random selection (not "first N") so a
 * teacher's sample isn't skewed toward whichever experiment happened to run
 * first.
 */
export async function assignConversationsForReview(teacherId: string, count: number) {
  const alreadyAssigned = await prisma.teacherEvaluation.findMany({
    where: { teacherId },
    select: { conversationId: true },
  });
  const excludeIds = new Set(alreadyAssigned.map((a) => a.conversationId));

  const candidates = await prisma.conversation.findMany({
    where: { status: "COMPLETED", id: { notIn: Array.from(excludeIds) } },
    select: { id: true },
  });

  const shuffled = candidates.map((c) => c.id).sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, count);

  const created = await prisma.$transaction(
    selected.map((conversationId) =>
      prisma.teacherEvaluation.create({
        data: {
          teacherId,
          conversationId,
          blindCode: generateBlindCode(),
          overallScore: 0,
        },
      })
    )
  );

  return created;
}
