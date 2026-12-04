import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { answerQuizSchema } from "@/lib/validation/student";
import { answerQuestion } from "@/server/services/student/quiz";

export async function POST(req: NextRequest, { params }: { params: Promise<{ attemptId: string }> }) {
  try {
    const session = await requireSession();
    const { attemptId } = await params;
    const input = answerQuizSchema.parse(await req.json());
    return NextResponse.json(await answerQuestion(session.userId, attemptId, input));
  } catch (error) {
    return apiError(error);
  }
}
