import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { startQuizSchema } from "@/lib/validation/student";
import { listQuizzes, startQuiz } from "@/server/services/student/quiz";

export async function GET() {
  try {
    const session = await requireSession();
    return NextResponse.json({ attempts: await listQuizzes(session.userId) });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const input = startQuizSchema.parse(await req.json());
    const attempt = await startQuiz(session.userId, input);
    return NextResponse.json({ attemptId: attempt.id });
  } catch (error) {
    return apiError(error);
  }
}
