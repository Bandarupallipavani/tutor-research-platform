import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { getQuiz } from "@/server/services/student/quiz";

export async function GET(_req: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  try {
    const session = await requireSession();
    const { attemptId } = await params;
    return NextResponse.json({ quiz: await getQuiz(session.userId, attemptId) });
  } catch (error) {
    return apiError(error);
  }
}
